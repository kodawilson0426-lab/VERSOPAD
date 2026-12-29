// VersoPad wave29 lane3 — romance depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like mysteryDepth.ts / backstoryDepth.ts /
// revealDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists relationship
// definitions and beats and owns undo; views render these
// derivations.
//
// A romance here is a writer-declared CONNECTION between declared
// people: the writer names the record, declares who is in it (the
// pair — two people, or more when the writer declares more; the
// record never assumes a count, a gender, a form, or an endpoint),
// and declares the apparatus around it. The definition records the
// form as the writer files it, what each person wants and where
// their boundaries sit (in the writer's words), what is between
// them (declared barriers: distance, timing, obligations,
// circumstance — never a villain by default), the shared threads
// the writer declares recurring (an activity, a place, an object,
// a ritual), the open questions between them, any agreements the
// people themselves have named, who already knows about the
// connection or the feelings in it, who does not, who is a
// confidant, how and to whom the writer means any disclosure to
// arrive, and where in the document they mean a choice to land.
// Writer-tagged beats record where the connection actually appears
// in the draft: meeting and re-meeting, shared time, closeness,
// support, recognition, disclosure, conflict, boundaries, repair,
// distance, separation, parting, reunion, choice, agreement, and
// the echo afterwards. Each beat also records, as the writer
// judges it, how visible the material is there (shown / hinted /
// withheld / read-differently / ambiguous), whom it reaches
// (reader, cast, both, nobody), how the people in it are aligned
// (mutual / one-sided / uncertain / differing, as filed), which
// declared barriers / shared threads / questions / agreements it
// touches, who is present, who learns of the connection, who is
// still unaware, which questions are still open in that section,
// and which present beats it touches.
//
// Nothing is inferred from manuscript text, and nothing is
// inferred about people either: a connection exists here because
// the writer declared it, not because two characters share scenes;
// closeness is closeness because the writer tagged it, not because
// dialogue reads warm; nobody "knows" about the connection here
// unless the writer declared or tagged them as knowing; two
// participants are together in a section only when a beat tags
// them present there; and no form the connection takes — together,
// apart, paused, private, public, ended, open-ended, renamed — is
// read as the destination the others were aiming at. Declared-but-
// never-placed barriers and placed-but-never-declared shared
// threads are reported side by side, neither record overwriting
// the other. Vocabulary is deliberately neutral and inclusive:
// people, participants, connection, closeness, distance, choice.
// No label assumes anyone's gender, orientation, relationship
// structure, or what a good outcome looks like.
//
// Deliberately distinct from its neighbours:
//   - arcDepth.ts tracks one character's change. A connection is
//     between people; each participant's arc is its own record
//     (linkedArcIds records the overlap).
//   - conflictDepth.ts tracks oppositions. A barrier or a conflict
//     beat here is filed by what it puts between these people,
//     there by the opposition it drives (linkedConflictIds).
//   - revealDepth.ts tracks withheld knowledge in general. Who
//     knows about this connection is one case of it, filed here
//     against the people it concerns (linkedRevealIds).
//   - climaxDepth.ts tracks declared peaks. A choice may land on
//     one; the choice and the peak are different records
//     (linkedClimaxIds).
//   - mysteryDepth.ts tracks a question under investigation. An
//     open question between two people is not an investigation
//     unless the writer files it as one elsewhere
//     (linkedMysteryIds).
//
// Descriptive, never graded, and deliberately no composite
// "romance score", no chemistry rating, and no verdict on whether
// people should be together: a connection that meets once and
// parts, closeness with no conflict on the page, conflict with no
// repair tagged, a choice made in the first section, a choice
// never made, distance that stands to the end, and an ending the
// writer files as complete are all structures. Each connection
// gets separate, inspectable derivations — declared shape, beat
// roles, declared-versus-placed barriers / shared threads /
// questions / agreements, who knows and who learns when, who is
// present together and how that togetherness is spaced, meet-to-
// closeness and meet-to-choice spans, conflict-to-repair and
// distance-to-reunion spans, choice placement against the writer's
// own target, closeness/conflict/distance balance, visibility
// balance, questions open at the choice and carried past it, gaps
// and runs — and the portfolio gets kind/status/scope mixes,
// meet / closeness / choice spacing, segment balance,
// co-occurrence, and concentration. No shape is presented as
// better than another; "ended" and "open-ended" are the writer's
// filing decisions, not verdicts this module reaches.
//
// Heuristics, stated plainly: beat roles fall into encounter /
// closeness / disclosure / conflict / distance / choice / echo
// groups (see ROMANCE_ENCOUNTER_ROLES and friends) and the derived
// state is read off which groups are present; choice shape names
// the third of the document the first choice-or-agreement beat
// falls in, with the final section called terminal; balance,
// spacing, visibility, and aftermath classes use documented
// thresholds over beat counts and section spans (see
// classifyRomanceBalance / classifyRomanceSpacing /
// classifyRomanceVisibility / classifyRomanceAftermath); meet,
// closeness, and choice spacing are the section distances between
// successive connections' first beats of that kind; segment
// balance splits sections into opening/middle/closing thirds by
// count; concentration is Shannon entropy over beat shares with
// the effective connection count exp(H) beside it; word spans are
// reported only when every section carries a word count, so a
// partial count never silently reweights the document. A beat is
// counted as the reader (or cast) being shown material only when
// its declared audience includes them AND its visibility is shown;
// hinted or ambiguous beats reaching an audience are counted
// separately as hints to that audience, never upgraded to
// knowledge, and material read differently is never counted as
// shown. Visibility, audience, alignment, and weight are writer
// judgements recorded per beat, never measured from the text.
// Section order is the order the caller supplies (draft order); a
// choice before any meeting, closeness before a meet beat, and a
// parting before a reunion are described as exactly that, since an
// established connection, a connection that predates the document,
// and a return the reader is trusted to file may all intend it.
//
// PRIVACY: same limit as codex.ts — callers must not compute or
// store romance data for locked private documents.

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

export interface RomanceDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Connection/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies (descriptive catalogs)                                 */
/* ------------------------------------------------------------------ */

export interface RomanceVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** What form of connection is declared. Closed vocabulary so
 *  mixes are comparable; "unspecified" is a legitimate
 *  declaration, not a missing one. No kind ranks above another,
 *  and none names an endpoint: a beginning and an established
 *  connection are different instruments, not stages on one road
 *  the writer is assumed to be travelling. */
export const ROMANCE_KINDS = [
  "beginning", "established", "rekindled", "long-distance",
  "private", "changing-form", "past", "possible", "unspecified",
] as const;
export type RomanceKind = (typeof ROMANCE_KINDS)[number];

export const ROMANCE_KIND_DEFS:
  readonly RomanceVocabDef<RomanceKind>[] = [
  { id: "beginning", name: "Beginning",
    description: "A connection forming inside this document: meeting, noticing, deciding what it is." },
  { id: "established", name: "Established",
    description: "The connection predates the document; the draft shows it living, changing, or being tested, not starting." },
  { id: "rekindled", name: "Rekindled",
    description: "People with a history meeting again, whatever either of them intends to do about it." },
  { id: "long-distance", name: "Long-distance",
    description: "Distance is a standing condition of the connection, in whatever form the people keep it." },
  { id: "private", name: "Private",
    description: "Kept between the people in it, by their choice or by circumstance, as the writer files it." },
  { id: "changing-form", name: "Changing form",
    description: "The connection is becoming something else — closer, looser, renamed — and the change is the record." },
  { id: "past", name: "Past",
    description: "A connection that has ended or belongs to an earlier time, present in the draft as memory, consequence, or echo." },
  { id: "possible", name: "Possible",
    description: "A connection that might form, or might have: the possibility itself is what the draft holds open." },
  { id: "unspecified", name: "Unspecified",
    description: "A connection is declared, kind not recorded. It still counts." },
];

export function romanceKindById(
  id: string,
): RomanceVocabDef<RomanceKind> | null {
  return ROMANCE_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's declared filing state for the connection. This
 *  is the writer's word, kept beside — never overwritten by —
 *  the state derived from beats; a connection declared "decided"
 *  with no choice beat is reported as exactly that mismatch,
 *  for the writer to settle. "Ended" and "open-ended" are
 *  complete designs, not unfinished ones: some connections are
 *  owed a sequel, and some are complete precisely where they
 *  stop. */
export const ROMANCE_STATUSES = [
  "planned", "meeting", "developing", "apart", "paused",
  "decided", "open-ended", "ended", "deferred",
  "discarded", "unspecified",
] as const;
export type RomanceStatus = (typeof ROMANCE_STATUSES)[number];

export const ROMANCE_STATUS_DEFS:
  readonly RomanceVocabDef<RomanceStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared before (or without yet) appearing in the draft." },
  { id: "meeting", name: "Meeting",
    description: "The people are encountering each other; what it becomes is not yet filed." },
  { id: "developing", name: "Developing",
    description: "In play: closeness, conflict, and distance accumulating, any choice still ahead or unmade." },
  { id: "apart", name: "Apart",
    description: "The people are separated — by distance, circumstance, or their own decision, as filed." },
  { id: "paused", name: "Paused",
    description: "Deliberately held where it is, by the people or by the writer; a pause is a state, not a stall." },
  { id: "decided", name: "Decided",
    description: "The writer considers the central choice made in the draft, whatever form the decision takes." },
  { id: "open-ended", name: "Open-ended",
    description: "The connection is left open by design in this document; the openness itself is the point." },
  { id: "ended", name: "Ended",
    description: "The connection has ended in the draft, as the writer files it. An ending is a complete shape." },
  { id: "deferred", name: "Deferred",
    description: "Deliberately pushed past this document or instalment." },
  { id: "discarded", name: "Discarded",
    description: "Deliberately set aside. The record stays readable; discarding is a decision, not a deletion." },
  { id: "unspecified", name: "Unspecified",
    description: "No declared state; the beats speak for themselves." },
];

export function romanceStatusById(
  id: string,
): RomanceVocabDef<RomanceStatus> | null {
  return ROMANCE_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** Where the connection sits in the document's structure. A
 *  document's central connection and one person's quiet subplot
 *  can share a section without being the same record. */
export const ROMANCE_SCOPES = [
  "document", "storyline", "character", "family",
  "world", "episode", "song", "unspecified",
] as const;
export type RomanceScope = (typeof ROMANCE_SCOPES)[number];

export const ROMANCE_SCOPE_DEFS:
  readonly RomanceVocabDef<RomanceScope>[] = [
  { id: "document", name: "Document",
    description: "A connection running through the whole piece." },
  { id: "storyline", name: "Storyline",
    description: "A connection inside one plotline; name it in the scope label." },
  { id: "character", name: "Character",
    description: "One person's connection, wherever in the document it is lived." },
  { id: "family", name: "Family",
    description: "A connection a household or family is arranged around, knowingly or not." },
  { id: "world", name: "World",
    description: "A connection the setting itself shapes: its customs, distances, and permissions." },
  { id: "episode", name: "Episode",
    description: "The connection behind one episode, chapter-arc, or instalment." },
  { id: "song", name: "Song",
    description: "The connection a song keeps circling: who the chorus is sung to, or about." },
  { id: "unspecified", name: "Unspecified",
    description: "Scope not recorded; the connection still counts." },
];

export function romanceScopeById(
  id: string,
): RomanceVocabDef<RomanceScope> | null {
  return ROMANCE_SCOPE_DEFS.find((d) => d.id === id) ?? null;
}

/** The role a tagged beat plays in the connection, in canonical
 *  meet-to-echo order (the order beats sort by inside one
 *  section). A connection need not use every role, or use them
 *  in this order across sections — order here is a sorting
 *  convention, not a template, and no role is a required step
 *  toward any other. */
export const ROMANCE_BEAT_ROLES = [
  "meet", "reunion",
  "shared-time", "closeness", "support", "recognition", "repair",
  "disclosure",
  "conflict",
  "distance", "separation", "parting",
  "boundary", "choice", "agreement",
  "echo",
  "unspecified",
] as const;
export type RomanceBeatRole = (typeof ROMANCE_BEAT_ROLES)[number];

export const ROMANCE_BEAT_ROLE_DEFS:
  readonly RomanceVocabDef<RomanceBeatRole>[] = [
  { id: "meet", name: "Meet",
    description: "The people encounter each other — first time, or first time that matters, as the writer files it." },
  { id: "reunion", name: "Reunion",
    description: "The people meet again after time or distance apart, in whatever form the meeting takes." },
  { id: "shared-time", name: "Shared time",
    description: "Time spent together that is itself the material: work, play, routine, a journey shared." },
  { id: "closeness", name: "Closeness",
    description: "A beat of nearness or trust between the people, in whatever form they express it." },
  { id: "support", name: "Support",
    description: "One person shows up for another: care, help, defence, or simply staying." },
  { id: "recognition", name: "Recognition",
    description: "A person names what they feel or what this is — to themselves or aloud, as tagged." },
  { id: "repair", name: "Repair",
    description: "After friction or harm: apology, restitution, a changed behaviour, a conversation that mends." },
  { id: "disclosure", name: "Disclosure",
    description: "Someone is told about the connection or the feelings in it — a participant, a confidant, a room." },
  { id: "conflict", name: "Conflict",
    description: "Friction between the people, or between the connection and what surrounds it, on the page." },
  { id: "distance", name: "Distance",
    description: "Space opens between the people — physical, emotional, or circumstantial, as filed." },
  { id: "separation", name: "Separation",
    description: "The people are apart for a stretch: a journey, an obligation, a decision to step back." },
  { id: "parting", name: "Parting",
    description: "A goodbye or an ending between the people, temporary or final as the writer files it." },
  { id: "boundary", name: "Boundary",
    description: "A person states a limit or a need, and the connection meets it, however it responds." },
  { id: "choice", name: "Choice",
    description: "A decision about the connection is made: to stay, go, change its form, name it, or leave it unnamed." },
  { id: "agreement", name: "Agreement",
    description: "The people name terms between them — what this is, what it asks, what it does not — in their own words." },
  { id: "echo", name: "Echo",
    description: "The connection recurs later at lower volume: a callback, a keepsake, a life lived in its aftermath." },
  { id: "unspecified", name: "Unspecified",
    description: "Part of this connection, role not recorded." },
];

export function romanceBeatRoleById(
  id: string,
): RomanceVocabDef<RomanceBeatRole> | null {
  return ROMANCE_BEAT_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** Roles that bring the people into each other's presence. */
export const ROMANCE_ENCOUNTER_ROLES: readonly RomanceBeatRole[] = [
  "meet", "reunion",
];
/** Roles that record nearness, care, or mending between them. */
export const ROMANCE_CLOSENESS_ROLES: readonly RomanceBeatRole[] = [
  "shared-time", "closeness", "support", "recognition", "repair",
];
/** Roles that tell someone about the connection. */
export const ROMANCE_DISCLOSURE_ROLES: readonly RomanceBeatRole[] = [
  "disclosure",
];
/** Roles that put friction on the page. A boundary is filed
 *  under choice, not conflict: stating a limit is a decision,
 *  whatever friction surrounds it. */
export const ROMANCE_CONFLICT_ROLES: readonly RomanceBeatRole[] = [
  "conflict",
];
/** Roles that open or record space between the people. */
export const ROMANCE_DISTANCE_ROLES: readonly RomanceBeatRole[] = [
  "distance", "separation", "parting",
];
/** Roles that decide or name the connection's terms. */
export const ROMANCE_CHOICE_ROLES: readonly RomanceBeatRole[] = [
  "boundary", "choice", "agreement",
];
/** The decision itself, short of named terms. */
export const ROMANCE_DECISION_ROLES: readonly RomanceBeatRole[] = [
  "choice",
];
/** Terms the people name between them. */
export const ROMANCE_AGREEMENT_ROLES: readonly RomanceBeatRole[] = [
  "agreement",
];
/** Roles where the document lives with what was decided. */
export const ROMANCE_AFTERMATH_ROLES: readonly RomanceBeatRole[] = [
  "echo",
];
/** Roles that work the connection without deciding it. */
export const ROMANCE_DEVELOPMENT_ROLES: readonly RomanceBeatRole[] = [
  ...ROMANCE_CLOSENESS_ROLES, ...ROMANCE_DISCLOSURE_ROLES,
  ...ROMANCE_CONFLICT_ROLES, ...ROMANCE_DISTANCE_ROLES,
];
/** Roles that tie the connection to a present beat by nature. */
export const ROMANCE_PRESENT_LINK_ROLES: readonly RomanceBeatRole[] = [
  "choice", "agreement",
];

/** How visible the material is at a beat, as the writer judges
 *  it — recorded separately from the role so a closeness beat
 *  can still be withheld from everyone and a disclosure can be
 *  read differently in plain sight. */
export const ROMANCE_VISIBILITIES = [
  "shown", "hinted", "withheld", "read-differently", "ambiguous",
  "unspecified",
] as const;
export type RomanceVisibility = (typeof ROMANCE_VISIBILITIES)[number];

export const ROMANCE_VISIBILITY_DEFS:
  readonly RomanceVocabDef<RomanceVisibility>[] = [
  { id: "shown", name: "Shown",
    description: "The material itself is on the page here, available to whomever the audience names." },
  { id: "hinted", name: "Hinted",
    description: "Only the outline is given: that something is there, not what it means to the people in it." },
  { id: "withheld", name: "Withheld",
    description: "The material is pointedly not given here, though the beat turns on it." },
  { id: "read-differently", name: "Read differently",
    description: "Given, but read another way — by the cast, the reader, or both, as the writer files it." },
  { id: "ambiguous", name: "Ambiguous",
    description: "Given in a form that supports more than one reading, and filed as doing so." },
  { id: "unspecified", name: "Unspecified",
    description: "Visibility not recorded for this beat." },
];

export function romanceVisibilityById(
  id: string,
): RomanceVocabDef<RomanceVisibility> | null {
  return ROMANCE_VISIBILITY_DEFS.find((d) => d.id === id) ?? null;
}

/** Whom a beat's material reaches, as the writer judges it.
 *  The reader knowing what the cast does not (and the reverse)
 *  is a structure this axis exists to make visible. */
export const ROMANCE_AUDIENCES = [
  "reader", "cast", "reader-and-cast", "nobody", "unspecified",
] as const;
export type RomanceAudience = (typeof ROMANCE_AUDIENCES)[number];

export const ROMANCE_AUDIENCE_DEFS:
  readonly RomanceVocabDef<RomanceAudience>[] = [
  { id: "reader", name: "Reader",
    description: "The material reaches the reader; the cast in the scene does not get it." },
  { id: "cast", name: "Cast",
    description: "Characters get it here; the reader is kept outside the telling." },
  { id: "reader-and-cast", name: "Reader and cast",
    description: "Reader and characters receive the material together, in the same beat." },
  { id: "nobody", name: "Nobody",
    description: "The beat turns on the connection and gives its material to no one: pure withholding." },
  { id: "unspecified", name: "Unspecified",
    description: "Audience not recorded for this beat." },
];

export function romanceAudienceById(
  id: string,
): RomanceVocabDef<RomanceAudience> | null {
  return ROMANCE_AUDIENCE_DEFS.find((d) => d.id === id) ?? null;
}

/** How the people in a beat are aligned, as the writer judges
 *  it. Alignment is filed per beat, never deduced from who is
 *  present: a one-sided beat is a structure, not a filing error,
 *  and differing wants are recorded without either being read
 *  as the obstacle. */
export const ROMANCE_ALIGNMENTS = [
  "mutual", "one-sided", "uncertain", "differing", "unspecified",
] as const;
export type RomanceAlignment = (typeof ROMANCE_ALIGNMENTS)[number];

export const ROMANCE_ALIGNMENT_DEFS:
  readonly RomanceVocabDef<RomanceAlignment>[] = [
  { id: "mutual", name: "Mutual",
    description: "The people in the beat want the same thing from it, as the writer files it." },
  { id: "one-sided", name: "One-sided",
    description: "The feeling or intention runs one way here, as the writer files it." },
  { id: "uncertain", name: "Uncertain",
    description: "Someone in the beat does not yet know what they want, or what this is." },
  { id: "differing", name: "Differing",
    description: "The people want different things, and both wants are on the record." },
  { id: "unspecified", name: "Unspecified",
    description: "Alignment not recorded for this beat." },
];

export function romanceAlignmentById(
  id: string,
): RomanceVocabDef<RomanceAlignment> | null {
  return ROMANCE_ALIGNMENT_DEFS.find((d) => d.id === id) ?? null;
}

/** Writer-judged weight of a beat in the connection. */
export type RomanceWeight = 1 | 2 | 3;
export const ROMANCE_WEIGHTS: readonly RomanceWeight[] = [1, 2, 3];

export const ROMANCE_WEIGHT_DEFS: readonly {
  weight: RomanceWeight;
  name: string;
  description: string;
}[] = [
  { weight: 1, name: "Light",
    description: "A touch: a glance held, an echo of the connection." },
  { weight: 2, name: "Standard",
    description: "A working beat of shared time, friction, or distance." },
  { weight: 3, name: "Load-bearing",
    description: "The beat the connection stands or falls on — often the choice itself." },
];

export function clampRomanceWeight(raw: unknown): RomanceWeight | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const n = Math.trunc(raw);
  return n === 1 || n === 2 || n === 3 ? n : null;
}

export const MAX_ROMANCES = 300;
export const MAX_ROMANCE_LINKS = 50;

/** Default absence (in whole sections) before a beat after a gap
 *  counts as a return rather than a continuation. */
export const DEFAULT_ROMANCE_RETURN_ABSENT_SECTIONS = 2;
/** Trailing sections after a still-developing connection's last
 *  beat before it is described as dormant. A description
 *  threshold, not a deadline: an open-ended, ended, paused, or
 *  deferred connection is exempt, since silence is its design. */
export const DEFAULT_ROMANCE_DORMANT_SECTIONS = 3;
/** Section distance at or under which two distinct connections'
 *  first choices count as clustered — decisions landing in one
 *  stretch of document, by design or by pile-up. */
export const DEFAULT_ROMANCE_CHOICE_CLUSTER_SECTIONS = 1;

/* ------------------------------------------------------------------ */
/* Definitions (writer-declared connections)                           */
/* ------------------------------------------------------------------ */

export interface RomanceDefinition {
  id: string;
  /** Writer's name for the connection ("Mara and Tom", "The
   *  ferry-route letters"). Names are the writer's; the record
   *  assumes nothing from them. */
  name: string;
  kind: RomanceKind;
  /** Writer's declared filing state; see ROMANCE_STATUSES. */
  status: RomanceStatus;
  scope: RomanceScope;
  /** Which character/storyline/… the scope names; "" for the
   *  document as a whole or when unrecorded. */
  scopeLabel: string;
  /** Opaque ids of the people in the connection — the declared
   *  pair, or more when the writer declares more. Empty is
   *  allowed: a named connection may be declared before its
   *  people are cast. Fewer than two is reported, not rejected,
   *  since a record may be mid-declaration. */
  participantIds: string[];
  /** What the connection is, in the writer's words. Empty is
   *  allowed — a named connection may be declared before it is
   *  described. */
  premise: string;
  /** What the people want, in the writer's words — each person's
   *  want kept on the record, none read as the obstacle. */
  wantsLabel: string;
  /** Boundaries and needs the writer declares for the people. */
  boundariesLabel: string;
  /** How care is shown between them, in the writer's words. */
  careLabel: string;
  /** The form the writer means the connection to take, if any
   *  ("staying, on new terms", "parting well", "never named").
   *  Recorded, never treated as the correct endpoint. */
  intendedForm: string;
  /** When any choice is meant to land, in the writer's words
   *  ("the harbour confrontation", "never, on purpose"). */
  choiceTimingLabel: string;
  /** Whom any disclosure is meant to reach; see
   *  ROMANCE_AUDIENCES. "nobody" is a complete intention. */
  intendedAudience: RomanceAudience;
  /** What rides on the connection: what choosing, or not
   *  choosing, costs each person. */
  stakes: string;
  /** What changes when the choice is made — for the people, the
   *  reader, or both, as declared. */
  whatChangesWhenChosen: string;
  /** Free notes: why this connection, what must not surface early. */
  notes: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Where the writer means the first choice to sit, as a 0..1
   *  position across the document's sections; null when
   *  undeclared. The placed choice's distance from this target
   *  is described, never scored. */
  targetChoicePosition: number | null;
  /** Opaque ids of open questions between the people the writer
   *  declares. Beats tag which are still open section by
   *  section; the ones open at the choice are read off the
   *  choice beats' own tags. */
  declaredQuestionIds: string[];
  /** Opaque ids of barriers the writer declares between them:
   *  distance, timing, obligations, circumstance. Beats tag
   *  which barrier they touch; declared-but-unplaced and
   *  placed-but-undeclared are both reported. */
  declaredBarrierIds: string[];
  /** Opaque ids of shared threads the writer declares recurring
   *  between them: an activity, place, object, or ritual. */
  declaredSharedThreadIds: string[];
  /** Opaque ids of agreements the people have named, as the
   *  writer declares them. */
  declaredAgreementIds: string[];
  /** Opaque ids of people who already know about the connection
   *  or the feelings in it when the document opens, as declared.
   *  A participant may be among them, or not. */
  knowerIds: string[];
  /** Opaque ids of people who do not know, as declared — the
   *  people the connection is private from, or open for. */
  unawareIds: string[];
  /** Opaque ids of confidants: people a participant talks to
   *  about the connection. A confidant not declared among the
   *  knowers is reported: being talked to without being told is
   *  a structure worth seeing. */
  confidantIds: string[];
  /** Opaque ids of present-tense beats (climax beats, scene
   *  beats, board cards) this connection is declared to feed.
   *  Beats may also link present beats section by section;
   *  the union is reported, with the sources kept apart. */
  linkedPresentBeatIds: string[];
  /** Opaque links to codex entities / character records the
   *  connection concerns, beyond participants and knowers. */
  linkedCharacterIds: string[];
  /** Opaque links to conflictDepth oppositions this connection
   *  drives or is driven by. */
  linkedConflictIds: string[];
  /** Opaque links to revealDepth secrets this disclosure carries. */
  linkedRevealIds: string[];
  /** Opaque links to climaxDepth peaks a choice lands on. */
  linkedClimaxIds: string[];
  /** Opaque links to arcDepth character arcs this connection
   *  tests or carries. */
  linkedArcIds: string[];
  /** Opaque links to foreshadowDepth promises these beats pay. */
  linkedForeshadowIds: string[];
  /** Opaque links to backstoryDepth past events this connection
   *  discloses or is shaped by. */
  linkedBackstoryIds: string[];
  /** Opaque links to mysteryDepth questions this connection holds. */
  linkedMysteryIds: string[];
  /** Opaque links to endingDepth candidates this connection feeds. */
  linkedEndingIds: string[];
  /** Retired connections stay readable and keep their beats;
   *  archiving is a filing decision, not a deletion. */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Fields the declared-shape checklist inspects. A checklist, not
 *  a grade — a planned connection may legitimately declare almost
 *  nothing beyond its name. */
export const ROMANCE_DECLARED_FIELDS = [
  "kind", "status", "scope", "participants", "premise",
  "wantsLabel", "boundariesLabel", "careLabel", "intendedForm",
  "choiceTimingLabel", "intendedAudience", "stakes",
  "whatChangesWhenChosen", "targetChoicePosition", "notes",
  "questions", "barriers", "sharedThreads", "agreements",
  "knowers", "unaware", "confidants", "presentBeatLinks", "links",
] as const;
export type RomanceDeclaredField =
  (typeof ROMANCE_DECLARED_FIELDS)[number];

export const romanceNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

const cleanTargetPosition = (raw: unknown): number | null =>
  typeof raw === "number" && Number.isFinite(raw) &&
    raw >= 0 && raw <= 1
    ? round2(raw) : null;

export function sanitizeRomanceDefinition(
  raw: unknown,
): RomanceDefinition | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 200);
  if (!id || !name) return null;
  return {
    id,
    name,
    kind: pickVocab(raw.kind, ROMANCE_KINDS, "unspecified"),
    status: pickVocab(raw.status, ROMANCE_STATUSES, "unspecified"),
    scope: pickVocab(raw.scope, ROMANCE_SCOPES, "unspecified"),
    scopeLabel: cleanText(raw.scopeLabel, 200),
    participantIds: cleanIdList(raw.participantIds, MAX_ROMANCE_LINKS),
    premise: cleanText(raw.premise, 1000),
    wantsLabel: cleanText(raw.wantsLabel, 1000),
    boundariesLabel: cleanText(raw.boundariesLabel, 1000),
    careLabel: cleanText(raw.careLabel, 1000),
    intendedForm: cleanText(raw.intendedForm, 1000),
    choiceTimingLabel: cleanText(raw.choiceTimingLabel, 200),
    intendedAudience: pickVocab(
      raw.intendedAudience, ROMANCE_AUDIENCES, "unspecified"),
    stakes: cleanText(raw.stakes, 1000),
    whatChangesWhenChosen: cleanText(raw.whatChangesWhenChosen, 1000),
    notes: cleanText(raw.notes, 2000),
    colorToken: cleanText(raw.colorToken, 64),
    targetChoicePosition: cleanTargetPosition(raw.targetChoicePosition),
    declaredQuestionIds: cleanIdList(
      raw.declaredQuestionIds, MAX_ROMANCE_LINKS),
    declaredBarrierIds: cleanIdList(
      raw.declaredBarrierIds, MAX_ROMANCE_LINKS),
    declaredSharedThreadIds: cleanIdList(
      raw.declaredSharedThreadIds, MAX_ROMANCE_LINKS),
    declaredAgreementIds: cleanIdList(
      raw.declaredAgreementIds, MAX_ROMANCE_LINKS),
    knowerIds: cleanIdList(raw.knowerIds, MAX_ROMANCE_LINKS),
    unawareIds: cleanIdList(raw.unawareIds, MAX_ROMANCE_LINKS),
    confidantIds: cleanIdList(raw.confidantIds, MAX_ROMANCE_LINKS),
    linkedPresentBeatIds: cleanIdList(
      raw.linkedPresentBeatIds, MAX_ROMANCE_LINKS),
    linkedCharacterIds: cleanIdList(
      raw.linkedCharacterIds, MAX_ROMANCE_LINKS),
    linkedConflictIds: cleanIdList(
      raw.linkedConflictIds, MAX_ROMANCE_LINKS),
    linkedRevealIds: cleanIdList(raw.linkedRevealIds, MAX_ROMANCE_LINKS),
    linkedClimaxIds: cleanIdList(raw.linkedClimaxIds, MAX_ROMANCE_LINKS),
    linkedArcIds: cleanIdList(raw.linkedArcIds, MAX_ROMANCE_LINKS),
    linkedForeshadowIds: cleanIdList(
      raw.linkedForeshadowIds, MAX_ROMANCE_LINKS),
    linkedBackstoryIds: cleanIdList(
      raw.linkedBackstoryIds, MAX_ROMANCE_LINKS),
    linkedMysteryIds: cleanIdList(raw.linkedMysteryIds, MAX_ROMANCE_LINKS),
    linkedEndingIds: cleanIdList(raw.linkedEndingIds, MAX_ROMANCE_LINKS),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; junk dropped, later duplicate id wins (and
 *  takes the later position), capped at MAX_ROMANCES. */
export function sanitizeRomanceDefinitions(
  raw: unknown,
): RomanceDefinition[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, RomanceDefinition>();
  for (const item of raw) {
    const definition = sanitizeRomanceDefinition(item);
    if (!definition) continue;
    byId.delete(definition.id);
    byId.set(definition.id, definition);
  }
  return [...byId.values()].slice(0, MAX_ROMANCES);
}

export interface RomanceUpsertResult {
  ok: boolean;
  definitions: RomanceDefinition[];
}

/** Pure upsert: replaces any definition with the same id (moving
 *  it to the end), appends otherwise. Invalid input is a no-op
 *  with ok=false; the input list is never mutated. */
export function upsertRomanceDefinition(
  definitions: readonly RomanceDefinition[],
  raw: unknown,
): RomanceUpsertResult {
  const definition = sanitizeRomanceDefinition(raw);
  if (!definition) return { ok: false, definitions: [...definitions] };
  const rest = definitions.filter((d) => d.id !== definition.id);
  return {
    ok: true,
    definitions: [...rest, definition].slice(-MAX_ROMANCES),
  };
}

export function removeRomanceDefinition(
  definitions: readonly RomanceDefinition[],
  id: string,
): RomanceDefinition[] {
  return definitions.filter((d) => d.id !== id);
}

export function romanceDefinitionById(
  definitions: readonly RomanceDefinition[],
  id: string,
): RomanceDefinition | null {
  return definitions.find((d) => d.id === id) ?? null;
}

/** Set a definition's declared status. A connection is not
 *  exclusive — many connections can develop at once, and one
 *  person may be declared in several records — so no other
 *  definition is touched. Unknown id / invalid status:
 *  ok=false, list unchanged. */
export function setRomanceStatus(
  definitions: readonly RomanceDefinition[],
  id: string,
  status: RomanceStatus,
): RomanceUpsertResult {
  if (!(ROMANCE_STATUSES as readonly string[]).includes(status) ||
      !romanceDefinitionById(definitions, id)) {
    return { ok: false, definitions: [...definitions] };
  }
  return {
    ok: true,
    definitions: definitions.map((d) =>
      d.id === id ? { ...d, status } : d),
  };
}

/** Which declared fields carry content. `links` counts any
 *  linked-* record list being present; participants, questions,
 *  barriers, shared threads, agreements, and who knows are
 *  their own fields, since the people and the knowledge are the
 *  core of the record. */
export function romanceDeclaredFields(
  definition: RomanceDefinition,
): { declared: RomanceDeclaredField[]; missing: RomanceDeclaredField[] } {
  const present: Record<RomanceDeclaredField, boolean> = {
    kind: definition.kind !== "unspecified",
    status: definition.status !== "unspecified",
    scope: definition.scope !== "unspecified",
    participants: definition.participantIds.length > 0,
    premise: definition.premise.length > 0,
    wantsLabel: definition.wantsLabel.length > 0,
    boundariesLabel: definition.boundariesLabel.length > 0,
    careLabel: definition.careLabel.length > 0,
    intendedForm: definition.intendedForm.length > 0,
    choiceTimingLabel: definition.choiceTimingLabel.length > 0,
    intendedAudience: definition.intendedAudience !== "unspecified",
    stakes: definition.stakes.length > 0,
    whatChangesWhenChosen: definition.whatChangesWhenChosen.length > 0,
    targetChoicePosition: definition.targetChoicePosition !== null,
    notes: definition.notes.length > 0,
    questions: definition.declaredQuestionIds.length > 0,
    barriers: definition.declaredBarrierIds.length > 0,
    sharedThreads: definition.declaredSharedThreadIds.length > 0,
    agreements: definition.declaredAgreementIds.length > 0,
    knowers: definition.knowerIds.length > 0,
    unaware: definition.unawareIds.length > 0,
    confidants: definition.confidantIds.length > 0,
    presentBeatLinks: definition.linkedPresentBeatIds.length > 0,
    links: definition.linkedCharacterIds.length +
      definition.linkedConflictIds.length +
      definition.linkedRevealIds.length +
      definition.linkedClimaxIds.length +
      definition.linkedArcIds.length +
      definition.linkedForeshadowIds.length +
      definition.linkedBackstoryIds.length +
      definition.linkedMysteryIds.length +
      definition.linkedEndingIds.length > 0,
  };
  const declared: RomanceDeclaredField[] = [];
  const missing: RomanceDeclaredField[] = [];
  for (const field of ROMANCE_DECLARED_FIELDS) {
    (present[field] ? declared : missing).push(field);
  }
  return { declared, missing };
}

/** Case-insensitive substring search over name, scope label,
 *  premise, intended form, choice timing, and stakes. Empty
 *  query returns every definition. */
export function searchRomanceDefinitions(
  definitions: readonly RomanceDefinition[],
  query: string,
): RomanceDefinition[] {
  const needle = romanceNameKey(query);
  if (!needle) return [...definitions];
  return definitions.filter((d) =>
    [d.name, d.scopeLabel, d.premise, d.intendedForm,
      d.choiceTimingLabel, d.stakes]
      .some((field) => field.toLowerCase().includes(needle)));
}

/* ------------------------------------------------------------------ */
/* Sections (caller-ordered draft order)                               */
/* ------------------------------------------------------------------ */

export interface RomanceSectionRef {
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

export function sanitizeRomanceSection(
  raw: unknown,
): RomanceSectionRef | null {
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

export interface SanitizedRomanceSections {
  sections: RomanceSectionRef[];
  /** Ids seen more than once; the first occurrence wins, since
   *  section order is positional and a later duplicate would move
   *  every beat after it. */
  duplicateIds: string[];
  /** Entries dropped as unusable. */
  dropped: number;
}

export function sanitizeRomanceSections(
  raw: unknown,
): SanitizedRomanceSections {
  if (!Array.isArray(raw)) {
    return { sections: [], duplicateIds: [], dropped: 0 };
  }
  const seen = new Set<string>();
  const sections: RomanceSectionRef[] = [];
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeRomanceSection(item);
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
export function romanceSectionsFromSections(
  raw: readonly unknown[],
): RomanceSectionRef[] {
  return sanitizeRomanceSections(raw).sections;
}

/* ------------------------------------------------------------------ */
/* Beats (writer-tagged connection in a section)                       */
/* ------------------------------------------------------------------ */

export interface RomanceBeat {
  romanceId: string;
  sectionId: string;
  role: RomanceBeatRole;
  /** How visible the material is here, writer-judged. */
  visibility: RomanceVisibility;
  /** Whom this beat's material reaches, writer-judged. */
  audience: RomanceAudience;
  /** How the people in the beat are aligned, writer-judged. */
  alignment: RomanceAlignment;
  weight: RomanceWeight;
  /** Opaque ids of declared participants this beat is about,
   *  whether or not they are present in the section. */
  participantIds: string[];
  /** Opaque ids of declared (or undeclared) barriers this beat
   *  touches. */
  barrierIds: string[];
  /** Opaque ids of shared threads this beat touches. */
  sharedThreadIds: string[];
  /** Opaque ids of open questions this beat touches. */
  questionIds: string[];
  /** Opaque ids of agreements this beat touches — named,
   *  kept, changed, or set aside, as the role files it. */
  agreementIds: string[];
  /** Opaque ids of barriers addressed at this beat, whatever
   *  its role — a support beat can address a barrier without
   *  being filed as a choice. Addressed is the writer's word;
   *  it does not mean the barrier is gone for good. */
  addressedBarrierIds: string[];
  /** Opaque ids of questions answered between the people at
   *  this beat, whatever its role. */
  answeredQuestionIds: string[];
  /** Opaque ids of people present at this beat. Togetherness is
   *  read off this list and the declared participants only —
   *  never from the role. Empty when nobody on the page is
   *  tagged; a connection carried in letters is a structure,
   *  not a gap. */
  presentIds: string[];
  /** Opaque ids of people who learn of the connection (or this
   *  piece of it) at this beat, as the writer tags them. */
  learnerIds: string[];
  /** Opaque ids of people still unaware of the connection
   *  after this beat, as the writer tags them. */
  stillUnawareIds: string[];
  /** Opaque ids of questions still open in this section, as
   *  the writer tags them. On a choice beat these are the
   *  questions open AT the choice; on echo beats, the ones
   *  carried past it. */
  openQuestionIds: string[];
  /** Opaque ids of present-tense beats this beat touches — the
   *  present scene it interrupts or reprices. */
  presentBeatIds: string[];
  /** Writer's note on what this beat holds between the people. */
  note: string;
  /** Optional snippet the writer pasted as evidence of the beat.
   *  Stored as given (whitespace-collapsed); never scanned. */
  evidence: string;
  updatedAt: number;
}

export function sanitizeRomanceBeat(raw: unknown): RomanceBeat | null {
  if (!isRecord(raw)) return null;
  const romanceId = cleanId(raw.romanceId);
  const sectionId = cleanId(raw.sectionId);
  if (!romanceId || !sectionId) return null;
  return {
    romanceId,
    sectionId,
    role: pickVocab(raw.role, ROMANCE_BEAT_ROLES, "unspecified"),
    visibility: pickVocab(
      raw.visibility, ROMANCE_VISIBILITIES, "unspecified"),
    audience: pickVocab(raw.audience, ROMANCE_AUDIENCES, "unspecified"),
    alignment: pickVocab(raw.alignment, ROMANCE_ALIGNMENTS, "unspecified"),
    weight: clampRomanceWeight(raw.weight) ?? 2,
    participantIds: cleanIdList(raw.participantIds, MAX_ROMANCE_LINKS),
    barrierIds: cleanIdList(raw.barrierIds, MAX_ROMANCE_LINKS),
    sharedThreadIds: cleanIdList(raw.sharedThreadIds, MAX_ROMANCE_LINKS),
    questionIds: cleanIdList(raw.questionIds, MAX_ROMANCE_LINKS),
    agreementIds: cleanIdList(raw.agreementIds, MAX_ROMANCE_LINKS),
    addressedBarrierIds: cleanIdList(
      raw.addressedBarrierIds, MAX_ROMANCE_LINKS),
    answeredQuestionIds: cleanIdList(
      raw.answeredQuestionIds, MAX_ROMANCE_LINKS),
    presentIds: cleanIdList(raw.presentIds, MAX_ROMANCE_LINKS),
    learnerIds: cleanIdList(raw.learnerIds, MAX_ROMANCE_LINKS),
    stillUnawareIds: cleanIdList(raw.stillUnawareIds, MAX_ROMANCE_LINKS),
    openQuestionIds: cleanIdList(raw.openQuestionIds, MAX_ROMANCE_LINKS),
    presentBeatIds: cleanIdList(raw.presentBeatIds, MAX_ROMANCE_LINKS),
    note: cleanText(raw.note, 1000),
    evidence: cleanText(raw.evidence, 1000),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const romanceBeatKey = (
  romanceId: string, sectionId: string, role: RomanceBeatRole,
): string => `${romanceId}\n${sectionId}\n${role}`;

/** Sanitize a list; junk dropped, later duplicate key wins. */
export function sanitizeRomanceBeats(raw: unknown): RomanceBeat[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, RomanceBeat>();
  for (const item of raw) {
    const beat = sanitizeRomanceBeat(item);
    if (!beat) continue;
    const key = romanceBeatKey(beat.romanceId, beat.sectionId, beat.role);
    byKey.delete(key);
    byKey.set(key, beat);
  }
  return [...byKey.values()];
}

export interface RomanceBeatUpsertResult {
  ok: boolean;
  beats: RomanceBeat[];
}

export function upsertRomanceBeat(
  beats: readonly RomanceBeat[],
  raw: unknown,
): RomanceBeatUpsertResult {
  const beat = sanitizeRomanceBeat(raw);
  if (!beat) return { ok: false, beats: [...beats] };
  const key = romanceBeatKey(beat.romanceId, beat.sectionId, beat.role);
  const rest = beats.filter(
    (b) => romanceBeatKey(b.romanceId, b.sectionId, b.role) !== key);
  return { ok: true, beats: [...rest, beat] };
}

export function removeRomanceBeat(
  beats: readonly RomanceBeat[],
  romanceId: string,
  sectionId: string,
  role: RomanceBeatRole,
): RomanceBeat[] {
  const key = romanceBeatKey(romanceId, sectionId, role);
  return beats.filter(
    (b) => romanceBeatKey(b.romanceId, b.sectionId, b.role) !== key);
}

export function romanceBeatFor(
  beats: readonly RomanceBeat[],
  romanceId: string,
  sectionId: string,
  role: RomanceBeatRole,
): RomanceBeat | null {
  return beats.find((b) => b.romanceId === romanceId &&
    b.sectionId === sectionId && b.role === role) ?? null;
}

export function romanceBeatsForRomance(
  beats: readonly RomanceBeat[],
  romanceId: string,
): RomanceBeat[] {
  return beats.filter((b) => b.romanceId === romanceId);
}

export function romanceBeatsForSection(
  beats: readonly RomanceBeat[],
  sectionId: string,
): RomanceBeat[] {
  return beats.filter((b) => b.sectionId === sectionId);
}

export interface PrunedRomanceBeats {
  beats: RomanceBeat[];
  /** Beats dropped because their connection or section is unknown. */
  dropped: RomanceBeat[];
}

/** Drop beats pointing at unknown connections/sections, reporting
 *  what was dropped rather than silently losing it. */
export function pruneRomanceBeats(
  beats: readonly RomanceBeat[],
  definitions: readonly RomanceDefinition[],
  sections: readonly RomanceSectionRef[],
): PrunedRomanceBeats {
  const romanceIds = new Set(definitions.map((d) => d.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const kept: RomanceBeat[] = [];
  const dropped: RomanceBeat[] = [];
  for (const beat of beats) {
    if (romanceIds.has(beat.romanceId) && sectionIds.has(beat.sectionId)) {
      kept.push(beat);
    } else {
      dropped.push(beat);
    }
  }
  return { beats: kept, dropped };
}

/* ------------------------------------------------------------------ */
/* Derived state, choice shape, balance, spacing, visibility, aftermath */
/* ------------------------------------------------------------------ */

/** State derived from beats alone, by which role groups are
 *  present. The writer's declared status is reported beside it,
 *  never overwritten. "Choice-made" records that a choice,
 *  boundary, or agreement beat exists — not that the choice was
 *  to stay, or that staying was the aim. */
export type RomanceDerivedState =
  | "unplaced"
  | "encounter-only"
  | "closeness-without-choice"
  | "conflict-or-distance"
  | "developing"
  | "choice-made"
  | "choice-with-aftermath"
  | "echo-only";

export const ROMANCE_DERIVED_STATES: readonly RomanceDerivedState[] = [
  "unplaced", "encounter-only", "closeness-without-choice",
  "conflict-or-distance", "developing", "choice-made",
  "choice-with-aftermath", "echo-only",
];

export const ROMANCE_DERIVED_STATE_DEFS:
  readonly RomanceVocabDef<RomanceDerivedState>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "Declared, with no beats in the draft yet." },
  { id: "encounter-only", name: "Encounter only",
    description: "The people meet (or meet again) and nothing further is tagged; a meeting can be the whole design." },
  { id: "closeness-without-choice", name: "Closeness without choice",
    description: "Closeness, support, or shared time on the page, with no conflict, distance, or choice tagged." },
  { id: "conflict-or-distance", name: "Conflict or distance",
    description: "Friction or space between the people, with no closeness and no choice tagged." },
  { id: "developing", name: "Developing",
    description: "Closeness alongside conflict or distance, and no choice tagged yet." },
  { id: "choice-made", name: "Choice made",
    description: "A boundary, choice, or agreement beat exists, with no beat after the first choice." },
  { id: "choice-with-aftermath", name: "Choice with aftermath",
    description: "A choice is tagged and the document lives past it in this connection's own beats." },
  { id: "echo-only", name: "Echo only",
    description: "Only echo or unspecified beats: the connection is present as aftermath or atmosphere, its substance elsewhere or earlier." },
];

export function romanceDerivedStateById(
  id: string,
): RomanceVocabDef<RomanceDerivedState> | null {
  return ROMANCE_DERIVED_STATE_DEFS.find((d) => d.id === id) ?? null;
}

export function deriveRomanceState(roles: {
  hasEncounter: boolean;
  hasCloseness: boolean;
  hasConflict: boolean;
  hasDistance: boolean;
  hasDisclosure: boolean;
  hasChoice: boolean;
  /** Any beat in a section after the first choice's section. */
  hasBeatAfterChoice: boolean;
  beatCount: number;
}): RomanceDerivedState {
  if (roles.beatCount === 0) return "unplaced";
  if (roles.hasChoice) {
    return roles.hasBeatAfterChoice
      ? "choice-with-aftermath" : "choice-made";
  }
  const friction = roles.hasConflict || roles.hasDistance;
  if (roles.hasCloseness && friction) return "developing";
  if (roles.hasCloseness) return "closeness-without-choice";
  if (friction) return "conflict-or-distance";
  if (roles.hasEncounter || roles.hasDisclosure) return "encounter-only";
  return "echo-only";
}

/** Where the first choice sits, by document third. A choice in
 *  the opening third and a choice in the final section are
 *  different shapes; neither is the correct one. */
export type RomanceChoiceShape =
  | "no-choice" | "unplaced" | "opening" | "middle" | "closing"
  | "terminal";

export const ROMANCE_CHOICE_SHAPES: readonly RomanceChoiceShape[] = [
  "no-choice", "unplaced", "opening", "middle", "closing", "terminal",
];

export const ROMANCE_CHOICE_SHAPE_DEFS:
  readonly RomanceVocabDef<RomanceChoiceShape>[] = [
  { id: "no-choice", name: "No choice",
    description: "Beats exist and none is filed as a boundary, choice, or agreement; the connection is left undecided on the page." },
  { id: "unplaced", name: "Unplaced",
    description: "No beats, so no choice placement to describe." },
  { id: "opening", name: "Opening",
    description: "The first choice falls in the opening third; the document lives with it for most of its length." },
  { id: "middle", name: "Middle",
    description: "The first choice falls in the middle third." },
  { id: "closing", name: "Closing",
    description: "The first choice falls in the closing third, before the final section." },
  { id: "terminal", name: "Terminal",
    description: "The first choice falls in the final section; the decision is the document's last word on the connection." },
];

export function romanceChoiceShapeById(
  id: string,
): RomanceVocabDef<RomanceChoiceShape> | null {
  return ROMANCE_CHOICE_SHAPE_DEFS.find((d) => d.id === id) ?? null;
}

export type RomanceSegmentId = "opening" | "middle" | "closing";
export const ROMANCE_SEGMENTS: readonly RomanceSegmentId[] = [
  "opening", "middle", "closing",
];

/** Segment of a section index, splitting sections into thirds
 *  by count. */
export const romanceSegmentOf = (
  index: number, sectionCount: number,
): RomanceSegmentId => {
  if (sectionCount <= 0) return "opening";
  const third = Math.floor((index * 3) / sectionCount);
  return ROMANCE_SEGMENTS[Math.min(2, Math.max(0, third))] as RomanceSegmentId;
};

export interface RomanceChoiceShapeInput {
  sectionCount: number;
  beatCount: number;
  choiceIndex: number | null;
}

export function classifyRomanceChoiceShape(
  input: RomanceChoiceShapeInput,
): RomanceChoiceShape {
  if (input.beatCount === 0) return "unplaced";
  if (input.choiceIndex === null) return "no-choice";
  if (input.sectionCount > 0 &&
      input.choiceIndex === input.sectionCount - 1) {
    return "terminal";
  }
  return romanceSegmentOf(input.choiceIndex, input.sectionCount);
}

/** Which side of the connection carries the most beats, as
 *  tagged. A balance description, never a verdict: a
 *  conflict-led connection and a closeness-led one are different
 *  instruments, and distance can be the subject rather than the
 *  problem. */
export type RomanceBalance =
  | "unplaced" | "encounter-only" | "closeness-led"
  | "conflict-led" | "distance-led" | "evenly-mixed";

export const ROMANCE_BALANCES: readonly RomanceBalance[] = [
  "unplaced", "encounter-only", "closeness-led",
  "conflict-led", "distance-led", "evenly-mixed",
];

export const ROMANCE_BALANCE_DEFS:
  readonly RomanceVocabDef<RomanceBalance>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats, so no balance to describe." },
  { id: "encounter-only", name: "Encounter only",
    description: "Meetings, disclosures, choices, or echoes, with no closeness, conflict, or distance tagged." },
  { id: "closeness-led", name: "Closeness-led",
    description: "Closeness beats outnumber conflict and distance beats together, as tagged." },
  { id: "conflict-led", name: "Conflict-led",
    description: "Conflict beats outnumber closeness and distance beats together, as tagged." },
  { id: "distance-led", name: "Distance-led",
    description: "Distance beats outnumber closeness and conflict beats together, as tagged." },
  { id: "evenly-mixed", name: "Evenly mixed",
    description: "No side outnumbers the other two together; the connection is worked from several directions." },
];

export function romanceBalanceById(
  id: string,
): RomanceVocabDef<RomanceBalance> | null {
  return ROMANCE_BALANCE_DEFS.find((d) => d.id === id) ?? null;
}

export interface RomanceBalanceInput {
  beatCount: number;
  closenessCount: number;
  conflictCount: number;
  distanceCount: number;
}

export function classifyRomanceBalance(
  input: RomanceBalanceInput,
): RomanceBalance {
  if (input.beatCount === 0) return "unplaced";
  const { closenessCount: c, conflictCount: f, distanceCount: d } = input;
  if (c + f + d === 0) return "encounter-only";
  if (c > f + d) return "closeness-led";
  if (f > c + d) return "conflict-led";
  if (d > c + f) return "distance-led";
  return "evenly-mixed";
}

/** How a connection's marked sections are spaced across the
 *  document. Thresholds over the mean distance between marked
 *  sections: at or under 1.5 sections apart is clustered, at or
 *  over 4 is sparse. Spacing is a rhythm description — a
 *  clustered connection and a sparse one keep different time,
 *  and neither keeps it wrong. */
export type RomanceSpacingClass =
  | "unplaced" | "single-beat" | "clustered" | "even" | "sparse";

export const ROMANCE_SPACING_CLASSES: readonly RomanceSpacingClass[] = [
  "unplaced", "single-beat", "clustered", "even", "sparse",
];

export const ROMANCE_SPACING_CLASS_DEFS:
  readonly RomanceVocabDef<RomanceSpacingClass>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No marked sections, so no spacing to describe." },
  { id: "single-beat", name: "Single beat",
    description: "One marked section; the connection appears once, which can be the whole design." },
  { id: "clustered", name: "Clustered",
    description: "Marked sections sit close together on average (mean distance at or under 1.5 sections)." },
  { id: "even", name: "Even",
    description: "Marked sections recur at a middle distance on average (mean distance between 1.5 and 4 sections)." },
  { id: "sparse", name: "Sparse",
    description: "Marked sections sit far apart on average (mean distance at or over 4 sections); long silences between appearances." },
];

export function romanceSpacingClassById(
  id: string,
): RomanceVocabDef<RomanceSpacingClass> | null {
  return ROMANCE_SPACING_CLASS_DEFS.find((d) => d.id === id) ?? null;
}

export interface RomanceSpacingInput {
  /** Distinct marked section indices, ascending. */
  markedIndices: readonly number[];
}

export function classifyRomanceSpacing(
  input: RomanceSpacingInput,
): RomanceSpacingClass {
  const marked = [...input.markedIndices].sort((a, b) => a - b);
  if (marked.length === 0) return "unplaced";
  if (marked.length === 1) return "single-beat";
  const gaps: number[] = [];
  for (let i = 1; i < marked.length; i += 1) {
    gaps.push((marked[i] as number) - (marked[i - 1] as number));
  }
  const mean = gaps.reduce((sum, g) => sum + g, 0) / gaps.length;
  if (mean <= 1.5) return "clustered";
  if (mean >= 4) return "sparse";
  return "even";
}

export type RomanceVisibilityClass =
  | "unplaced" | "shown-led" | "hinted-led" | "withheld-led"
  | "mixed-visibility";

export const ROMANCE_VISIBILITY_CLASSES:
  readonly RomanceVisibilityClass[] = [
  "unplaced", "shown-led", "hinted-led", "withheld-led",
  "mixed-visibility",
];

export const ROMANCE_VISIBILITY_CLASS_DEFS:
  readonly RomanceVocabDef<RomanceVisibilityClass>[] = [
  { id: "unplaced", name: "Unplaced",
    description: "No beats, so no visibility balance to describe." },
  { id: "shown-led", name: "Shown-led",
    description: "Shown beats outnumber hinted-like and withheld-like beats together." },
  { id: "hinted-led", name: "Hinted-led",
    description: "Hinted or ambiguous beats outnumber shown and withheld-like beats together." },
  { id: "withheld-led", name: "Withheld-led",
    description: "Withheld or read-differently beats outnumber shown and hinted-like beats together." },
  { id: "mixed-visibility", name: "Mixed visibility",
    description: "No visibility side leads; the connection is given and held in comparable measure." },
];

export function romanceVisibilityClassById(
  id: string,
): RomanceVocabDef<RomanceVisibilityClass> | null {
  return ROMANCE_VISIBILITY_CLASS_DEFS.find((d) => d.id === id) ?? null;
}

export interface RomanceVisibilityClassInput {
  beatCount: number;
  shownCount: number;
  /** Hinted + ambiguous beats. */
  hintedCount: number;
  /** Withheld + read-differently beats. */
  withheldCount: number;
}

export function classifyRomanceVisibility(
  input: RomanceVisibilityClassInput,
): RomanceVisibilityClass {
  if (input.beatCount === 0) return "unplaced";
  const { shownCount: s, hintedCount: h, withheldCount: w } = input;
  if (s + h + w === 0) return "mixed-visibility";
  if (s > h + w) return "shown-led";
  if (h > s + w) return "hinted-led";
  if (w > s + h) return "withheld-led";
  return "mixed-visibility";
}

/** How the document lives past the first choice, in this
 *  connection's own beats. Thresholds over the tail after the
 *  choice: no later beat is unabsorbed, a tail of one section
 *  is immediate, a tail over two sections covering at least
 *  half the marked span is a long tail. A terminal choice is
 *  unabsorbed by construction — the decision as the last word
 *  is a shape, not a shortfall. */
export type RomanceAftermath =
  | "no-choice" | "unplaced" | "unabsorbed" | "immediate"
  | "gradual" | "long-tail";

export const ROMANCE_AFTERMATHS: readonly RomanceAftermath[] = [
  "no-choice", "unplaced", "unabsorbed", "immediate",
  "gradual", "long-tail",
];

export const ROMANCE_AFTERMATH_DEFS:
  readonly RomanceVocabDef<RomanceAftermath>[] = [
  { id: "no-choice", name: "No choice",
    description: "No choice beat, so no aftermath to describe." },
  { id: "unplaced", name: "Unplaced",
    description: "No beats at all." },
  { id: "unabsorbed", name: "Unabsorbed",
    description: "A choice with no beat of this connection after it; the decision lands and the document moves on." },
  { id: "immediate", name: "Immediate",
    description: "The connection's beats run one section past the choice and then stop." },
  { id: "gradual", name: "Gradual",
    description: "Beats continue past the choice without dominating the connection's span." },
  { id: "long-tail", name: "Long tail",
    description: "Most of the connection's marked span sits after the choice: living with the decision is the subject." },
];

export function romanceAftermathById(
  id: string,
): RomanceVocabDef<RomanceAftermath> | null {
  return ROMANCE_AFTERMATH_DEFS.find((d) => d.id === id) ?? null;
}

export interface RomanceAftermathInput {
  beatCount: number;
  choiceIndex: number | null;
  lastBeatIndex: number | null;
  firstBeatIndex: number | null;
}

export function classifyRomanceAftermath(
  input: RomanceAftermathInput,
): RomanceAftermath {
  if (input.beatCount === 0) return "unplaced";
  if (input.choiceIndex === null || input.lastBeatIndex === null) {
    return "no-choice";
  }
  const tail = input.lastBeatIndex - input.choiceIndex;
  if (tail <= 0) return "unabsorbed";
  if (tail === 1) return "immediate";
  const span = input.firstBeatIndex === null
    ? tail : input.lastBeatIndex - input.firstBeatIndex;
  if (tail > 2 && span > 0 && tail / span >= 0.5) return "long-tail";
  return "gradual";
}

export interface RomanceMixEntry<T extends string> {
  id: T;
  count: number;
  share: number;
}

const mixOf = <T extends string>(
  values: readonly T[], vocab: readonly T[],
): RomanceMixEntry<T>[] => {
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
 *  (meet before closeness before … before echo). */
const ROLE_RANK = new Map<RomanceBeatRole, number>(
  ROMANCE_BEAT_ROLES.map((role, i) => [role, i]));

export interface RomancePlacedBeat extends RomanceBeat {
  sectionIndex: number;
  segment: RomanceSegmentId;
}

export interface RomanceReturn {
  /** Index of the marked section the connection returns in. */
  sectionIndex: number;
  sectionId: string;
  /** Whole unmarked sections immediately before the return. */
  absentSections: number;
}

export interface RomanceRun {
  startIndex: number;
  endIndex: number;
  length: number;
}

export interface RomanceSegmentProfile {
  segment: RomanceSegmentId;
  beatCount: number;
  encounterCount: number;
  closenessCount: number;
  disclosureCount: number;
  conflictCount: number;
  distanceCount: number;
  choiceCount: number;
  echoCount: number;
}

export type RomanceWeightDirection =
  "none" | "single" | "rising" | "falling" | "flat" | "mixed";

/** One declared-or-placed apparatus item's path through the
 *  beats: a barrier, shared thread, question, or agreement. The
 *  resolution fields mean addressed for a barrier and answered
 *  for a question, and are always empty for a shared thread or
 *  agreement, which recur or are named but not resolved. An
 *  item the writer declared but no beat tags has beatCount 0
 *  and null indices — declared, not yet placed. */
export interface RomanceEntityTrack {
  entityId: string;
  /** True when the writer declared this item on the definition. */
  declared: boolean;
  /** First / last section where a beat tags this item. */
  firstTaggedIndex: number | null;
  lastTaggedIndex: number | null;
  /** Beats tagging this item, in any of its tag lists. */
  beatCount: number;
  /** Tagged in a section before / at / after the first choice. */
  taggedBeforeChoice: boolean;
  taggedAtChoice: boolean;
  taggedAfterChoice: boolean;
  /** First section where this item is addressed / answered, as
   *  tagged; null when never. */
  resolutionIndex: number | null;
  /** Beats addressing / answering this item. */
  resolutionCount: number;
}

/** One question's path around the choice, from beat
 *  open-question tags. A question open at the choice and still
 *  open afterwards is carried past the choice unresolved, as
 *  tagged — a decision made with a question still open is a
 *  structure, not a contradiction. */
export interface RomanceQuestionTrack {
  questionId: string;
  /** First section index where this question is tagged open. */
  firstOpenIndex: number;
  lastOpenIndex: number;
  /** Beats tagging this question open. */
  beatCount: number;
  /** True when tagged open on a choice beat. */
  openAtChoice: boolean;
  /** True when tagged open in a section after the first choice. */
  openAfterChoice: boolean;
  /** True when the writer also declared it on the definition. */
  declared: boolean;
}

/** One declared participant's presence in the beats, from beat
 *  present / participant tags. Togetherness is read off present
 *  tags only; a participant a beat is about but who is not
 *  tagged present is recorded separately, since a connection
 *  carried in absence — letters, memory, a name spoken — is a
 *  structure worth seeing. */
export interface RomanceParticipantTrack {
  participantId: string;
  /** Beats tagging this participant present. */
  presentCount: number;
  firstPresentIndex: number | null;
  lastPresentIndex: number | null;
  /** Beats about this participant (participantIds) where they
   *  are not tagged present. */
  aboutWhileAbsentCount: number;
  /** True when tagged present on a meet/reunion beat. */
  presentAtEncounter: boolean;
  /** True when tagged present on a choice beat. */
  presentAtChoice: boolean;
  /** Sections where this participant and at least one other
   *  declared participant are tagged present together. */
  togetherSectionCount: number;
  /** Sections where this participant is the only declared
   *  participant tagged present. */
  aloneSectionCount: number;
}

/** One person's knowledge of the connection, from the
 *  definition's declared knowers / unaware / confidants and the
 *  beats' present / learner / still-unaware tags. Nobody here
 *  knows anything the writer did not declare or tag.
 *  Participants are tracked separately for presence; a person
 *  can be both, and the records are kept apart. */
export interface RomanceKnowledgeTrack {
  personId: string;
  /** Declared to know about the connection before the document opens. */
  declaredKnower: boolean;
  /** Declared not to know when the document opens. */
  declaredUnaware: boolean;
  /** Declared to be a confidant. */
  isConfidant: boolean;
  /** Declared as a participant in the connection. */
  isParticipant: boolean;
  /** First section where a beat tags this person learning;
   *  null when never tagged learning. */
  firstLearnIndex: number | null;
  /** Beats tagging this person learning. */
  learnCount: number;
  /** Beats tagging this person present. */
  presentCount: number;
  /** First section where a beat tags this person present. */
  firstPresentIndex: number | null;
  /** True when tagged present on a disclosure beat. */
  presentAtDisclosure: boolean;
  /** True when tagged present on a choice beat. */
  presentAtChoice: boolean;
  /** Beats tagging this person still unaware. */
  stillUnawareCount: number;
  /** Last section tagging this person still unaware. */
  lastStillUnawareIndex: number | null;
}

/** A change in the recorded visibility, in beat order.
 *  Unspecified beats do not break the chain; they are skipped. */
export interface RomanceVisibilityTransition {
  sectionIndex: number;
  sectionId: string;
  from: RomanceVisibility;
  to: RomanceVisibility;
}

export interface RomanceTrack {
  romanceId: string;
  name: string;
  kind: RomanceKind;
  declaredStatus: RomanceStatus;
  scope: RomanceScope;
  scopeLabel: string;
  intendedAudience: RomanceAudience;
  archived: boolean;
  /** Declared participants, in declared order. */
  participantIds: string[];
  participantCount: number;
  declaredFields: RomanceDeclaredField[];
  missingFields: RomanceDeclaredField[];
  state: RomanceDerivedState;
  choiceShape: RomanceChoiceShape;
  balance: RomanceBalance;
  spacingClass: RomanceSpacingClass;
  visibilityClass: RomanceVisibilityClass;
  aftermath: RomanceAftermath;
  /** True when declared status and derived state tell different
   *  stories (decided but no choice in the beats; planned,
   *  open-ended, ended, or deferred but already decided in the
   *  beats). Described for the writer to settle; neither record
   *  is corrected here. */
  statusMismatch: boolean;
  beats: RomancePlacedBeat[];
  beatCount: number;
  /** Distinct sections carrying at least one beat. */
  sectionCount: number;
  /** Distinct marked sections / document sections. */
  coverage: number;
  roleMix: RomanceMixEntry<RomanceBeatRole>[];
  visibilityMix: RomanceMixEntry<RomanceVisibility>[];
  audienceMix: RomanceMixEntry<RomanceAudience>[];
  alignmentMix: RomanceMixEntry<RomanceAlignment>[];
  encounterCount: number;
  closenessCount: number;
  disclosureCount: number;
  conflictCount: number;
  distanceCount: number;
  choiceCount: number;
  decisionCount: number;
  agreementCount: number;
  developmentCount: number;
  echoCount: number;
  meetCount: number;
  reunionCount: number;
  sharedTimeCount: number;
  supportCount: number;
  recognitionCount: number;
  repairCount: number;
  boundaryCount: number;
  separationCount: number;
  partingCount: number;
  /** Beats filed mutual / one-sided / uncertain / differing. */
  mutualCount: number;
  oneSidedCount: number;
  uncertainCount: number;
  differingCount: number;
  /** Beats filed shown / hinted-or-ambiguous /
   *  withheld-or-read-differently — the visibility inputs. */
  shownVisibilityCount: number;
  hintedVisibilityCount: number;
  withheldVisibilityCount: number;
  firstBeatIndex: number | null;
  lastBeatIndex: number | null;
  /** Role of the canonically last beat (latest section, then role
   *  order); null when unplaced. */
  finalBeatRole: RomanceBeatRole | null;
  firstEncounterIndex: number | null;
  firstMeetIndex: number | null;
  firstClosenessIndex: number | null;
  firstDisclosureIndex: number | null;
  firstConflictIndex: number | null;
  firstDistanceIndex: number | null;
  firstChoiceIndex: number | null;
  firstChoicePosition: number | null;
  lastChoiceIndex: number | null;
  firstDecisionIndex: number | null;
  firstAgreementIndex: number | null;
  firstEchoIndex: number | null;
  /** Visibility, audience, alignment, and weight of the first
   *  choice beat, as tagged there. */
  choiceVisibility: RomanceVisibility | null;
  choiceAudience: RomanceAudience | null;
  choiceAlignment: RomanceAlignment | null;
  choiceWeight: RomanceWeight | null;
  /** Declared target choice position beside the placed one; the
   *  delta is placed − target (positive = choice sits later
   *  than declared). Null unless both exist. Described, never
   *  scored. */
  targetChoicePosition: number | null;
  placementDelta: number | null;
  /** First choice index − first encounter index; null unless an
   *  encounter sits at or before the choice. An established
   *  connection may choose with no encounter tagged at all. */
  meetToChoiceSections: number | null;
  /** That span as a share of the document's section range (0..1). */
  meetToChoiceShare: number | null;
  /** Words from the start of the first encounter section to the
   *  start of the first-choice section. Null unless every
   *  section has a word count and the span is measurable. */
  meetToChoiceWords: number | null;
  /** First encounter to first closeness, and first closeness to
   *  first choice, when each sits at or before the next. */
  meetToClosenessSections: number | null;
  closenessToChoiceSections: number | null;
  /** First conflict to the first repair at or after it; null
   *  when no repair is tagged at or after the first conflict.
   *  Conflict without tagged repair is a structure, not a gap. */
  conflictToRepairSections: number | null;
  firstRepairAtOrAfterConflictIndex: number | null;
  /** First distance to the first reunion or choice at or after
   *  it, whichever comes first. */
  distanceToReturnSections: number | null;
  /** First echo at/after the choice − choice index; null when
   *  the choice is unabsorbed or absent. */
  choiceToEchoSections: number | null;
  /** Last beat index − first choice index: how far the document
   *  runs past the choice in this connection's own beats. Null
   *  when nothing has been chosen. */
  aftermathTailSections: number | null;
  developmentBeforeChoiceCount: number;
  /** Development beats after the first choice — the connection
   *  still being worked after a decision, or a second movement. */
  developmentAfterChoiceCount: number;
  closenessBeforeChoiceCount: number;
  closenessAfterChoiceCount: number;
  conflictBeforeChoiceCount: number;
  conflictAfterChoiceCount: number;
  distanceBeforeChoiceCount: number;
  distanceAfterChoiceCount: number;
  beatsBeforeChoice: number;
  beatsAfterChoice: number;
  /* Declared-versus-placed apparatus. Placed ids are the union
   * of the relevant beat tag lists (for barriers, barrierIds
   * plus addressedBarrierIds; for questions, questionIds plus
   * answeredQuestionIds plus openQuestionIds). All id lists
   * sorted. */
  declaredBarrierIds: string[];
  placedBarrierIds: string[];
  unplacedDeclaredBarrierIds: string[];
  undeclaredPlacedBarrierIds: string[];
  /** Declared barriers placed / declared barriers; 0 when none
   *  declared. A placement share, not a grade. */
  barrierPlacementShare: number;
  barriers: RomanceEntityTrack[];
  /** Barriers addressed anywhere, and declared-or-placed
   *  barriers never addressed — still standing between the
   *  people, as tagged. */
  addressedBarrierIds: string[];
  unaddressedBarrierIds: string[];
  declaredSharedThreadIds: string[];
  placedSharedThreadIds: string[];
  unplacedDeclaredSharedThreadIds: string[];
  undeclaredPlacedSharedThreadIds: string[];
  sharedThreadPlacementShare: number;
  sharedThreads: RomanceEntityTrack[];
  declaredQuestionIds: string[];
  placedQuestionIds: string[];
  unplacedDeclaredQuestionIds: string[];
  undeclaredPlacedQuestionIds: string[];
  questionPlacementShare: number;
  questionEntities: RomanceEntityTrack[];
  answeredQuestionIds: string[];
  /** Declared-or-placed questions never answered between the
   *  people, as tagged. */
  unansweredQuestionIds: string[];
  declaredAgreementIds: string[];
  placedAgreementIds: string[];
  unplacedDeclaredAgreementIds: string[];
  undeclaredPlacedAgreementIds: string[];
  agreementPlacementShare: number;
  agreements: RomanceEntityTrack[];
  /** First beat whose audience includes the reader and whose
   *  visibility is shown — where the reader is given the
   *  material. Null when the reader is never given it
   *  outright. Read-differently material never counts as shown. */
  firstReaderShownIndex: number | null;
  /** First beat hinting or leaving ambiguous material to the reader. */
  firstReaderHintIndex: number | null;
  /** First beat whose audience includes the cast and whose
   *  visibility is shown. */
  firstCastShownIndex: number | null;
  /** First beat hinting or leaving ambiguous material to the cast. */
  firstCastHintIndex: number | null;
  /** Cast-shown index − reader-shown index: positive means the
   *  reader was given the material before the cast, negative
   *  the reverse. Null unless both exist. */
  readerCastKnowledgeGap: number | null;
  readerShownBeatCount: number;
  castShownBeatCount: number;
  /** Beats giving their material to nobody — pure withholding beats. */
  nobodyAudienceCount: number;
  /** Presence tracks for declared participants, declared order. */
  participants: RomanceParticipantTrack[];
  /** Sections where at least two declared participants are
   *  tagged present together, ascending. Togetherness is read
   *  off present tags only, never from a beat's role. */
  togetherIndices: number[];
  togetherSectionCount: number;
  /** Marked sections where exactly one declared participant is
   *  tagged present, and where none is. */
  soloSectionCount: number;
  absentSectionCount: number;
  /** Distances between successive together sections; the
   *  spacing of the people's shared presence, as tagged. */
  togetherGaps: number[];
  longestTogetherGap: number | null;
  meanTogetherGap: number | null;
  /** Participants never tagged present, and participants tagged
   *  present at the first choice. Sorted. */
  neverPresentParticipantIds: string[];
  participantsAtChoiceIds: string[];
  /** Knowledge tracks for everyone declared or tagged. Sorted by
   *  first learn/present index, then id. */
  knowledge: RomanceKnowledgeTrack[];
  /** Distinct people declared or tagged in any knowledge role. */
  personCount: number;
  /** Declared knowers / unaware / confidants, as declared. Sorted. */
  declaredKnowerIds: string[];
  declaredUnawareIds: string[];
  confidantIds: string[];
  /** Confidants not declared among the knowers. Sorted. */
  confidantsNotKnowersIds: string[];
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
  /** Confidants never tagged present or learning — declared as
   *  talked-to, absent from the beats. Sorted. */
  absentConfidantIds: string[];
  /** Participants declared unaware of the connection or the
   *  feelings in it — one person not yet knowing what the
   *  writer has declared. Sorted. */
  unawareParticipantIds: string[];
  /** Participants declared among the knowers. Sorted. */
  knowerParticipantIds: string[];
  /** People tagged still unaware in a section after the first
   *  disclosure — the telling passed them by, as tagged. Sorted. */
  stillUnawareAfterDisclosureIds: string[];
  /** People tagged still unaware in a section after the first
   *  choice. Sorted. */
  stillUnawareAfterChoiceIds: string[];
  /** Present-beat links declared on the definition. Sorted. */
  declaredPresentBeatIds: string[];
  /** Present-beat links tagged on beats. Sorted. */
  beatPresentBeatIds: string[];
  /** Union of declared and beat-tagged present-beat links. */
  presentBeatIds: string[];
  presentBeatLinkCount: number;
  /** Beats carrying at least one present-beat link, and beats
   *  whose role ties the connection to the present (choice /
   *  agreement) whether or not a link id is recorded. */
  presentLinkedBeatCount: number;
  presentLinkRoleCount: number;
  /** Present-linked beats before / in / after the first
   *  choice's section. */
  presentLinksBeforeChoice: number;
  presentLinksAtChoice: number;
  presentLinksAfterChoice: number;
  /** Questions tagged open on a choice beat — open at the
   *  choice, as tagged there. Sorted. */
  openAtChoiceQuestionIds: string[];
  /** Of those, the ones still tagged open after the choice. */
  questionsCarriedPastChoiceIds: string[];
  /** Declared questions no choice beat tags open. */
  declaredQuestionsAbsentAtChoiceIds: string[];
  /** Questions tagged open at the choice the definition did
   *  not declare. */
  undeclaredQuestionsAtChoiceIds: string[];
  questions: RomanceQuestionTrack[];
  questionCount: number;
  /** Last recorded non-unspecified visibility. */
  finalVisibility: RomanceVisibility;
  visibilityTransitions: RomanceVisibilityTransition[];
  segments: RomanceSegmentProfile[];
  returns: RomanceReturn[];
  runs: RomanceRun[];
  /** Distances between successive marked sections, in order. */
  beatGaps: number[];
  meanBeatGap: number | null;
  medianBeatGap: number | null;
  /** Largest run of whole unmarked sections between two marked
   *  sections; null with fewer than two marked sections. */
  longestGap: number | null;
  sectionsBeforeFirstBeat: number | null;
  sectionsAfterLastBeat: number | null;
  /** Document sections after the first choice. */
  sectionsAfterChoice: number | null;
  meanWeight: number | null;
  maxWeight: RomanceWeight | null;
  /** Section of the canonically first heaviest beat; beside
   *  firstChoiceIndex it shows whether the heaviest tagged beat
   *  is the choice. Null when unplaced. */
  heaviestBeatIndex: number | null;
  heaviestBeatIsChoice: boolean | null;
  /** Mean weight of beats before / after the choice section.
   *  Null when a side is empty or nothing has been chosen. */
  meanWeightBeforeChoice: number | null;
  meanWeightAfterChoice: number | null;
  weightDirection: RomanceWeightDirection;
  notes: RomanceDepthNote[];
}

export interface AnalyzeRomancesOptions {
  returnAbsentSections?: number;
  dormantSections?: number;
  choiceClusterSections?: number;
}

const cleanThreshold = (raw: unknown, fallback: number): number =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= 0
    ? Math.trunc(raw) : fallback;

const isDecided = (state: RomanceDerivedState): boolean =>
  state === "choice-made" || state === "choice-with-aftermath";

const statusMismatchOf = (
  declared: RomanceStatus, state: RomanceDerivedState,
): boolean => {
  switch (declared) {
    case "decided": return !isDecided(state);
    case "planned": return isDecided(state);
    case "open-ended": return isDecided(state);
    case "ended": return isDecided(state);
    case "deferred": return isDecided(state);
    default: return false;
  }
};

const sortedIds = (ids: Iterable<string>): string[] =>
  [...new Set(ids)].sort((a, b) => a.localeCompare(b));

const medianOf = (sorted: readonly number[]): number | null =>
  sorted.length === 0 ? null
  : sorted.length % 2 === 1
    ? (sorted[Math.floor(sorted.length / 2)] as number)
    : round2(((sorted[sorted.length / 2 - 1] as number) +
        (sorted[sorted.length / 2] as number)) / 2);

const meanOf = (values: readonly number[]): number | null =>
  values.length === 0 ? null
  : round2(values.reduce((sum, v) => sum + v, 0) / values.length);

function trackNotes(
  definition: RomanceDefinition,
  track: Omit<RomanceTrack, "notes">,
  dormantAfter: number,
): RomanceDepthNote[] {
  const notes: RomanceDepthNote[] = [];
  const push = (code: string, message: string) =>
    notes.push({ code, severity: "info", message, refId: definition.id });
  const live = !definition.archived && definition.status !== "discarded";
  if (track.state === "unplaced" && live &&
      definition.status !== "planned") {
    push("unplaced-romance",
      `"${definition.name}" is declared but has no beats; it is a design, not yet a draft.`);
  }
  if (definition.participantIds.length < 2 && live) {
    push("participants-incomplete",
      `"${definition.name}" declares ${definition.participantIds.length} participant(s); the pair is not fully cast on the record yet.`);
  }
  if (track.statusMismatch) {
    push("status-mismatch",
      `"${definition.name}" is declared "${definition.status}" while its beats read "${track.state}"; the writer's filing and the beats disagree.`);
  }
  if (track.state === "encounter-only" && live &&
      definition.status !== "open-ended" &&
      definition.status !== "deferred" &&
      definition.status !== "ended") {
    push("encounter-never-developed",
      `"${definition.name}" is met but never developed or decided in the beats; a meeting that stands alone, or a connection still to place.`);
  }
  if (track.state === "developing" && live &&
      definition.status !== "open-ended" &&
      definition.status !== "deferred") {
    push("developing-undecided",
      `"${definition.name}" is developing with no choice recorded; the connection is open, by design or by draft state.`);
  }
  if (track.aftermath === "unabsorbed" && live &&
      definition.status !== "deferred") {
    push("choice-unabsorbed",
      `"${definition.name}" is decided with no beat after the choice; the decision lands and the document moves on.`);
  }
  if (track.decisionCount > 1) {
    push("multiple-choices",
      `"${definition.name}" has ${track.decisionCount} choice beats; a decision in movements, revisited, or two connections filed as one.`);
  }
  if (track.firstChoiceIndex !== null &&
      track.firstEncounterIndex !== null &&
      track.firstChoiceIndex < track.firstEncounterIndex) {
    push("choice-before-meet",
      `"${definition.name}" is decided before any meeting is tagged; an established connection, a decision made in absence, or beats filed out of order.`);
  }
  if (track.firstClosenessIndex !== null &&
      track.firstEncounterIndex !== null &&
      track.firstClosenessIndex < track.firstEncounterIndex) {
    push("closeness-before-meet",
      `"${definition.name}" records closeness before any meeting is tagged; a connection that predates the document, or a meet still to place.`);
  }
  if (track.conflictCount > 0 && track.repairCount === 0 && live) {
    push("conflict-without-repair",
      `"${definition.name}" records conflict with no repair tagged; friction that stands, or mending that happens off the record.`);
  }
  if (track.distanceCount > 0 && track.reunionCount === 0 &&
      track.choiceCount === 0 && live &&
      definition.status !== "ended" &&
      definition.status !== "open-ended") {
    push("distance-standing",
      `"${definition.name}" records distance with no reunion or choice tagged after it; space that stands to the end, as filed.`);
  }
  if (track.unplacedDeclaredBarrierIds.length > 0 && live) {
    push("declared-barriers-unplaced",
      `"${definition.name}" declares barrier(s) ${track.unplacedDeclaredBarrierIds.join(", ")} that no beat tags; declared circumstance not yet on the page.`);
  }
  if (track.undeclaredPlacedBarrierIds.length > 0) {
    push("undeclared-barriers-placed",
      `"${definition.name}" tags barrier(s) ${track.undeclaredPlacedBarrierIds.join(", ")} the definition does not declare; the draft's circumstance has outgrown the record, or the record is stale.`);
  }
  if (track.unplacedDeclaredSharedThreadIds.length > 0 && live) {
    push("declared-shared-threads-unplaced",
      `"${definition.name}" declares shared thread(s) ${track.unplacedDeclaredSharedThreadIds.join(", ")} that no beat tags; declared, not yet recurring on the page.`);
  }
  if (track.unaddressedBarrierIds.length > 0 &&
      track.choiceCount > 0) {
    push("barriers-unaddressed-at-choice",
      `"${definition.name}" is decided while barrier(s) ${track.unaddressedBarrierIds.join(", ")} were never addressed; they are still standing between the people, as tagged.`);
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
      `"${definition.name}" is shown to the reader with no beat showing it to the cast; the cast is living beside a connection only the reader holds material on.`);
  }
  if (track.firstCastShownIndex !== null &&
      track.firstReaderShownIndex === null && track.beatCount > 0) {
    push("cast-knows-reader-does-not",
      `"${definition.name}" is shown to the cast with no beat showing it to the reader; the telling happens off the reader's page.`);
  }
  if (track.questionsCarriedPastChoiceIds.length > 0) {
    push("questions-carried-past-choice",
      `"${definition.name}" carries ${track.questionsCarriedPastChoiceIds.length} question(s) open through its choice and past it: ${track.questionsCarriedPastChoiceIds.join(", ")}.`);
  }
  if (track.confidantsNotKnowersIds.length > 0) {
    push("confidant-not-knower",
      `"${definition.name}" is talked over with ${track.confidantsNotKnowersIds.join(", ")}, not declared among its knowers; they may be hearing around the thing itself.`);
  }
  if (track.knowerUnawareOverlapIds.length > 0) {
    push("knower-also-unaware",
      `"${definition.name}" declares ${track.knowerUnawareOverlapIds.join(", ")} as both knower and unaware; the two records disagree.`);
  }
  if (track.unawareParticipantIds.length > 0) {
    push("participant-unaware",
      `"${definition.name}" declares participant(s) ${track.unawareParticipantIds.join(", ")} unaware of the connection or the feelings in it, as filed.`);
  }
  if (track.absentConfidantIds.length > 0 && track.beatCount > 0) {
    push("confidant-absent",
      `"${definition.name}" declares confidant(s) ${track.absentConfidantIds.join(", ")} whom no beat tags present or learning; talked-to in the design, absent from its beats.`);
  }
  if (track.stillUnawareAfterChoiceIds.length > 0) {
    push("still-unaware-after-choice",
      `"${definition.name}" is decided while ${track.stillUnawareAfterChoiceIds.join(", ")} is still tagged unaware after it; the decision passed them by.`);
  }
  if (track.beatCount > 0 && track.togetherSectionCount === 0 &&
      definition.participantIds.length >= 2) {
    push("never-together",
      `"${definition.name}" has beats but no section tags two declared participants present together; a connection carried in absence, or presence still to tag.`);
  }
  if (track.beatCount > 0 && track.presentBeatLinkCount === 0 &&
      track.presentLinkRoleCount === 0 && live) {
    push("no-present-beat-link",
      `"${definition.name}" is worked with no present-beat link and no choice or agreement beat; the connection is on the page, its present-tense touch is unrecorded.`);
  }
  if (track.placementDelta !== null &&
      Math.abs(track.placementDelta) >= 0.25 && live) {
    push("choice-drifted-from-target",
      `"${definition.name}" is decided at ${track.firstChoicePosition} of the document against a declared target of ${track.targetChoicePosition}; the choice has drifted as the draft grew, or the target is stale.`);
  }
  if ((definition.status === "meeting" ||
        definition.status === "developing") &&
      track.choiceCount === 0 &&
      track.sectionsAfterLastBeat !== null &&
      track.sectionsAfterLastBeat >= dormantAfter &&
      track.sectionsAfterLastBeat > 0) {
    push("dormant-romance",
      `"${definition.name}" is ${definition.status} but untouched for the last ${track.sectionsAfterLastBeat} section(s); gathering, or gone quiet.`);
  }
  if (definition.status === "discarded" && isDecided(track.state)) {
    push("discarded-but-decided",
      `"${definition.name}" is discarded but decided in the beats; kept readable, as discarded connections are.`);
  }
  return notes;
}

function buildTrack(
  definition: RomanceDefinition,
  placed: RomancePlacedBeat[],
  sections: readonly RomanceSectionRef[],
  returnAbsent: number,
  dormantAfter: number,
): RomanceTrack {
  const sectionCount = sections.length;
  const beats = [...placed].sort((a, b) =>
    a.sectionIndex - b.sectionIndex ||
    (ROLE_RANK.get(a.role) ?? 99) - (ROLE_RANK.get(b.role) ?? 99));
  const inGroup = (group: readonly RomanceBeatRole[]) =>
    beats.filter((b) => group.includes(b.role));
  const encounters = inGroup(ROMANCE_ENCOUNTER_ROLES);
  const closeness = inGroup(ROMANCE_CLOSENESS_ROLES);
  const disclosures = inGroup(ROMANCE_DISCLOSURE_ROLES);
  const conflicts = inGroup(ROMANCE_CONFLICT_ROLES);
  const distances = inGroup(ROMANCE_DISTANCE_ROLES);
  const choices = inGroup(ROMANCE_CHOICE_ROLES);
  const decisions = inGroup(ROMANCE_DECISION_ROLES);
  const agreementsBeats = inGroup(ROMANCE_AGREEMENT_ROLES);
  const development = inGroup(ROMANCE_DEVELOPMENT_ROLES);
  const echoes = inGroup(ROMANCE_AFTERMATH_ROLES);
  const firstChoice = choices[0] ?? null;
  const lastChoice = choices[choices.length - 1] ?? null;
  const choiceIndex = firstChoice?.sectionIndex ?? null;
  const firstBeat = beats[0] ?? null;
  const lastBeat = beats[beats.length - 1] ?? null;
  const markedIndices = sortedIds(
    beats.map((b) => String(b.sectionIndex)))
    .map(Number).sort((a, b) => a - b);
  const shownVisibility = beats.filter((b) => b.visibility === "shown");
  const hintedVisibility = beats.filter(
    (b) => b.visibility === "hinted" || b.visibility === "ambiguous");
  const withheldVisibility = beats.filter(
    (b) => b.visibility === "withheld" ||
      b.visibility === "read-differently");
  const state = deriveRomanceState({
    hasEncounter: encounters.length > 0,
    hasCloseness: closeness.length > 0,
    hasConflict: conflicts.length > 0,
    hasDistance: distances.length > 0,
    hasDisclosure: disclosures.length > 0,
    hasChoice: choices.length > 0,
    hasBeatAfterChoice: choiceIndex !== null &&
      beats.some((b) => b.sectionIndex > choiceIndex),
    beatCount: beats.length,
  });
  const firstIndexOf = (list: RomancePlacedBeat[]): number | null =>
    list[0]?.sectionIndex ?? null;
  const spanBetween = (
    from: number | null, to: number | null,
  ): number | null =>
    from !== null && to !== null && from <= to ? to - from : null;
  const wordsBetween = (
    from: number | null, to: number | null,
  ): number | null => {
    if (from === null || to === null || from > to) return null;
    if (!sections.every((s) => s.wordCount !== null)) return null;
    let total = 0;
    for (let i = from; i < to; i += 1) {
      total += sections[i]?.wordCount ?? 0;
    }
    return total;
  };
  const countRole = (role: RomanceBeatRole): number =>
    beats.filter((b) => b.role === role).length;
  const beforeChoice = (list: RomancePlacedBeat[]): number =>
    choiceIndex === null ? 0
    : list.filter((b) => b.sectionIndex < choiceIndex).length;
  const afterChoice = (list: RomancePlacedBeat[]): number =>
    choiceIndex === null ? 0
    : list.filter((b) => b.sectionIndex > choiceIndex).length;

  /* Declared-versus-placed apparatus. */
  const entityTracks = (
    declared: readonly string[],
    tagged: (beat: RomancePlacedBeat) => string[],
    resolved: (beat: RomancePlacedBeat) => string[],
  ): {
    tracks: RomanceEntityTrack[];
    placedIds: string[];
    unplacedDeclaredIds: string[];
    undeclaredPlacedIds: string[];
    placementShare: number;
    resolvedIds: string[];
    unresolvedIds: string[];
  } => {
    const declaredSet = new Set(declared);
    const placedSet = new Set<string>();
    for (const beat of beats) {
      for (const id of tagged(beat)) placedSet.add(id);
      for (const id of resolved(beat)) placedSet.add(id);
    }
    const all = sortedIds([...declaredSet, ...placedSet]);
    const tracks = all.map((entityId) => {
      const tagging = beats.filter((b) =>
        tagged(b).includes(entityId) || resolved(b).includes(entityId));
      const resolving = beats.filter((b) =>
        resolved(b).includes(entityId));
      return {
        entityId,
        declared: declaredSet.has(entityId),
        firstTaggedIndex: tagging[0]?.sectionIndex ?? null,
        lastTaggedIndex:
          tagging[tagging.length - 1]?.sectionIndex ?? null,
        beatCount: tagging.length,
        taggedBeforeChoice: choiceIndex !== null &&
          tagging.some((b) => b.sectionIndex < choiceIndex),
        taggedAtChoice: choiceIndex !== null &&
          tagging.some((b) => b.sectionIndex === choiceIndex),
        taggedAfterChoice: choiceIndex !== null &&
          tagging.some((b) => b.sectionIndex > choiceIndex),
        resolutionIndex: resolving[0]?.sectionIndex ?? null,
        resolutionCount: resolving.length,
      };
    });
    const resolvedIds = sortedIds(tracks
      .filter((t) => t.resolutionCount > 0).map((t) => t.entityId));
    return {
      tracks,
      placedIds: sortedIds(placedSet),
      unplacedDeclaredIds: sortedIds(
        [...declaredSet].filter((id) => !placedSet.has(id))),
      undeclaredPlacedIds: sortedIds(
        [...placedSet].filter((id) => !declaredSet.has(id))),
      placementShare: declaredSet.size === 0 ? 0
        : share([...declaredSet].filter((id) => placedSet.has(id)).length,
            declaredSet.size),
      resolvedIds,
      unresolvedIds: sortedIds(all.filter(
        (id) => !resolvedIds.includes(id))),
    };
  };
  const barrierSet = entityTracks(
    definition.declaredBarrierIds,
    (b) => b.barrierIds, (b) => b.addressedBarrierIds);
  const threadSet = entityTracks(
    definition.declaredSharedThreadIds,
    (b) => b.sharedThreadIds, () => []);
  const questionSet = entityTracks(
    definition.declaredQuestionIds,
    (b) => [...b.questionIds, ...b.openQuestionIds],
    (b) => b.answeredQuestionIds);
  const agreementSet = entityTracks(
    definition.declaredAgreementIds,
    (b) => b.agreementIds, () => []);

  /* Reader / cast visibility. */
  const reachesReader = (b: RomancePlacedBeat): boolean =>
    b.audience === "reader" || b.audience === "reader-and-cast";
  const reachesCast = (b: RomancePlacedBeat): boolean =>
    b.audience === "cast" || b.audience === "reader-and-cast";
  const firstShown = (
    reaches: (b: RomancePlacedBeat) => boolean,
  ): number | null =>
    beats.find((b) => reaches(b) && b.visibility === "shown")
      ?.sectionIndex ?? null;
  const firstHint = (
    reaches: (b: RomancePlacedBeat) => boolean,
  ): number | null =>
    beats.find((b) => reaches(b) &&
      (b.visibility === "hinted" || b.visibility === "ambiguous"))
      ?.sectionIndex ?? null;
  const firstReaderShownIndex = firstShown(reachesReader);
  const firstCastShownIndex = firstShown(reachesCast);

  /* Participants and togetherness (present tags only). */
  const participantSet = new Set(definition.participantIds);
  const presentParticipantsAt = (index: number): string[] => {
    const present = new Set<string>();
    for (const beat of beats) {
      if (beat.sectionIndex !== index) continue;
      for (const id of beat.presentIds) {
        if (participantSet.has(id)) present.add(id);
      }
    }
    return [...present];
  };
  const togetherIndices = markedIndices.filter(
    (index) => presentParticipantsAt(index).length >= 2);
  const soloSectionCount = markedIndices.filter(
    (index) => presentParticipantsAt(index).length === 1).length;
  const absentSectionCount = markedIndices.filter(
    (index) => presentParticipantsAt(index).length === 0).length;
  const togetherGaps: number[] = [];
  for (let i = 1; i < togetherIndices.length; i += 1) {
    togetherGaps.push(
      (togetherIndices[i] as number) - (togetherIndices[i - 1] as number));
  }
  const participants: RomanceParticipantTrack[] =
    definition.participantIds.map((participantId) => {
      const present = beats.filter(
        (b) => b.presentIds.includes(participantId));
      const aboutAbsent = beats.filter((b) =>
        b.participantIds.includes(participantId) &&
        !b.presentIds.includes(participantId));
      return {
        participantId,
        presentCount: present.length,
        firstPresentIndex: present[0]?.sectionIndex ?? null,
        lastPresentIndex:
          present[present.length - 1]?.sectionIndex ?? null,
        aboutWhileAbsentCount: aboutAbsent.length,
        presentAtEncounter: encounters.some(
          (b) => b.presentIds.includes(participantId)),
        presentAtChoice: choices.some(
          (b) => b.presentIds.includes(participantId)),
        togetherSectionCount: togetherIndices.filter((index) =>
          presentParticipantsAt(index).includes(participantId)).length,
        aloneSectionCount: markedIndices.filter((index) => {
          const here = presentParticipantsAt(index);
          return here.length === 1 && here[0] === participantId;
        }).length,
      };
    });

  /* Who knows. */
  const knowerSet = new Set(definition.knowerIds);
  const unawareSet = new Set(definition.unawareIds);
  const confidantSet = new Set(definition.confidantIds);
  const personIds = new Set<string>([
    ...definition.participantIds, ...definition.knowerIds,
    ...definition.unawareIds, ...definition.confidantIds,
  ]);
  for (const beat of beats) {
    for (const id of [...beat.presentIds, ...beat.learnerIds,
      ...beat.stillUnawareIds]) {
      personIds.add(id);
    }
  }
  const knowledge: RomanceKnowledgeTrack[] = [...personIds].map(
    (personId) => {
      const learning = beats.filter((b) => b.learnerIds.includes(personId));
      const present = beats.filter((b) => b.presentIds.includes(personId));
      const still = beats.filter(
        (b) => b.stillUnawareIds.includes(personId));
      return {
        personId,
        declaredKnower: knowerSet.has(personId),
        declaredUnaware: unawareSet.has(personId),
        isConfidant: confidantSet.has(personId),
        isParticipant: participantSet.has(personId),
        firstLearnIndex: learning[0]?.sectionIndex ?? null,
        learnCount: learning.length,
        presentCount: present.length,
        firstPresentIndex: present[0]?.sectionIndex ?? null,
        presentAtDisclosure: disclosures.some(
          (b) => b.presentIds.includes(personId)),
        presentAtChoice: choices.some(
          (b) => b.presentIds.includes(personId)),
        stillUnawareCount: still.length,
        lastStillUnawareIndex:
          still[still.length - 1]?.sectionIndex ?? null,
      };
    }).sort((a, b) => {
      const aKey = a.firstLearnIndex ?? a.firstPresentIndex ??
        Number.MAX_SAFE_INTEGER;
      const bKey = b.firstLearnIndex ?? b.firstPresentIndex ??
        Number.MAX_SAFE_INTEGER;
      return aKey - bKey || a.personId.localeCompare(b.personId);
    });
  const learnerIds = sortedIds(knowledge
    .filter((k) => k.learnCount > 0).map((k) => k.personId));
  const firstDisclosureIndex = firstIndexOf(disclosures);
  const stillUnawareAfter = (index: number | null): string[] =>
    index === null ? [] : sortedIds(beats
      .filter((b) => b.sectionIndex > index)
      .flatMap((b) => b.stillUnawareIds));

  /* Present-beat links and open questions. */
  const beatPresentBeatIds = sortedIds(
    beats.flatMap((b) => b.presentBeatIds));
  const declaredPresentBeatIds = sortedIds(definition.linkedPresentBeatIds);
  const presentBeatIds = sortedIds(
    [...declaredPresentBeatIds, ...beatPresentBeatIds]);
  const presentLinked = beats.filter((b) => b.presentBeatIds.length > 0);
  const openAtChoiceQuestionIds = sortedIds(
    choices.flatMap((b) => b.openQuestionIds));
  const openQuestionBeats = beats.filter(
    (b) => b.openQuestionIds.length > 0);
  const questions: RomanceQuestionTrack[] = sortedIds(
    openQuestionBeats.flatMap((b) => b.openQuestionIds)).map(
    (questionId) => {
      const tagging = openQuestionBeats.filter(
        (b) => b.openQuestionIds.includes(questionId));
      return {
        questionId,
        firstOpenIndex: tagging[0]?.sectionIndex ?? 0,
        lastOpenIndex: tagging[tagging.length - 1]?.sectionIndex ?? 0,
        beatCount: tagging.length,
        openAtChoice: choices.some(
          (b) => b.openQuestionIds.includes(questionId)),
        openAfterChoice: choiceIndex !== null &&
          tagging.some((b) => b.sectionIndex > choiceIndex),
        declared: definition.declaredQuestionIds.includes(questionId),
      };
    });

  /* Segments, returns, runs, gaps. */
  const segments: RomanceSegmentProfile[] = ROMANCE_SEGMENTS.map(
    (segment) => {
      const here = beats.filter((b) => b.segment === segment);
      const groupCount = (group: readonly RomanceBeatRole[]): number =>
        here.filter((b) => group.includes(b.role)).length;
      return {
        segment,
        beatCount: here.length,
        encounterCount: groupCount(ROMANCE_ENCOUNTER_ROLES),
        closenessCount: groupCount(ROMANCE_CLOSENESS_ROLES),
        disclosureCount: groupCount(ROMANCE_DISCLOSURE_ROLES),
        conflictCount: groupCount(ROMANCE_CONFLICT_ROLES),
        distanceCount: groupCount(ROMANCE_DISTANCE_ROLES),
        choiceCount: groupCount(ROMANCE_CHOICE_ROLES),
        echoCount: groupCount(ROMANCE_AFTERMATH_ROLES),
      };
    });
  const returns: RomanceReturn[] = [];
  const runs: RomanceRun[] = [];
  const beatGaps: number[] = [];
  for (let i = 0; i < markedIndices.length; i += 1) {
    const index = markedIndices[i] as number;
    if (i === 0) {
      runs.push({ startIndex: index, endIndex: index, length: 1 });
      continue;
    }
    const previous = markedIndices[i - 1] as number;
    const gap = index - previous;
    beatGaps.push(gap);
    if (gap === 1) {
      const run = runs[runs.length - 1] as RomanceRun;
      run.endIndex = index;
      run.length += 1;
    } else {
      runs.push({ startIndex: index, endIndex: index, length: 1 });
      const absent = gap - 1;
      if (absent >= returnAbsent) {
        returns.push({
          sectionIndex: index,
          sectionId: sections[index]?.id ?? "",
          absentSections: absent,
        });
      }
    }
  }
  const visibilityTransitions: RomanceVisibilityTransition[] = [];
  let lastVisibility: RomanceVisibility = "unspecified";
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
  const weights = beats.map((b) => b.weight);
  const maxWeight = weights.length === 0 ? null
    : (Math.max(...weights) as RomanceWeight);
  const heaviest = maxWeight === null ? null
    : beats.find((b) => b.weight === maxWeight) ?? null;
  const meanWeightOf = (list: RomancePlacedBeat[]): number | null =>
    list.length === 0 ? null
    : round2(list.reduce((sum, b) => sum + b.weight, 0) / list.length);
  let weightDirection: RomanceWeightDirection = "none";
  if (beats.length === 1) weightDirection = "single";
  else if (beats.length > 1) {
    const half = Math.floor(beats.length / 2);
    const early = meanWeightOf(beats.slice(0, half)) ?? 0;
    const late = meanWeightOf(beats.slice(half)) ?? 0;
    weightDirection = late > early ? "rising"
      : late < early ? "falling" : "flat";
    const diffs = weights.slice(1).map(
      (w, i) => w - (weights[i] as number));
    if (diffs.some((d) => d > 0) && diffs.some((d) => d < 0)) {
      weightDirection = "mixed";
    }
  }
  const firstEncounterIndex = firstIndexOf(encounters);
  const firstClosenessIndex = firstIndexOf(closeness);
  const firstConflictIndex = firstIndexOf(conflicts);
  const firstDistanceIndex = firstIndexOf(distances);
  const repairAfterConflict = firstConflictIndex === null ? null
    : beats.find((b) => b.role === "repair" &&
        b.sectionIndex >= firstConflictIndex) ?? null;
  const returnAfterDistance = firstDistanceIndex === null ? null
    : beats.find((b) => (b.role === "reunion" ||
        ROMANCE_CHOICE_ROLES.includes(b.role)) &&
        b.sectionIndex >= firstDistanceIndex) ?? null;
  const echoAtOrAfterChoice = choiceIndex === null ? null
    : echoes.find((b) => b.sectionIndex >= choiceIndex) ?? null;
  const declared = romanceDeclaredFields(definition);
  const firstChoicePosition = choiceIndex === null ? null
    : positionOf(choiceIndex, sectionCount);

  const partial: Omit<RomanceTrack, "notes"> = {
    romanceId: definition.id,
    name: definition.name,
    kind: definition.kind,
    declaredStatus: definition.status,
    scope: definition.scope,
    scopeLabel: definition.scopeLabel,
    intendedAudience: definition.intendedAudience,
    archived: definition.archived,
    participantIds: [...definition.participantIds],
    participantCount: definition.participantIds.length,
    declaredFields: declared.declared,
    missingFields: declared.missing,
    state,
    choiceShape: classifyRomanceChoiceShape({
      sectionCount, beatCount: beats.length, choiceIndex }),
    balance: classifyRomanceBalance({
      beatCount: beats.length,
      closenessCount: closeness.length,
      conflictCount: conflicts.length,
      distanceCount: distances.length,
    }),
    spacingClass: classifyRomanceSpacing({ markedIndices }),
    visibilityClass: classifyRomanceVisibility({
      beatCount: beats.length,
      shownCount: shownVisibility.length,
      hintedCount: hintedVisibility.length,
      withheldCount: withheldVisibility.length,
    }),
    aftermath: classifyRomanceAftermath({
      beatCount: beats.length,
      choiceIndex,
      lastBeatIndex: lastBeat?.sectionIndex ?? null,
      firstBeatIndex: firstBeat?.sectionIndex ?? null,
    }),
    statusMismatch: statusMismatchOf(definition.status, state),
    beats,
    beatCount: beats.length,
    sectionCount: markedIndices.length,
    coverage: share(markedIndices.length, sectionCount),
    roleMix: mixOf(beats.map((b) => b.role), ROMANCE_BEAT_ROLES),
    visibilityMix: mixOf(
      beats.map((b) => b.visibility), ROMANCE_VISIBILITIES),
    audienceMix: mixOf(beats.map((b) => b.audience), ROMANCE_AUDIENCES),
    alignmentMix: mixOf(
      beats.map((b) => b.alignment), ROMANCE_ALIGNMENTS),
    encounterCount: encounters.length,
    closenessCount: closeness.length,
    disclosureCount: disclosures.length,
    conflictCount: conflicts.length,
    distanceCount: distances.length,
    choiceCount: choices.length,
    decisionCount: decisions.length,
    agreementCount: agreementsBeats.length,
    developmentCount: development.length,
    echoCount: echoes.length,
    meetCount: countRole("meet"),
    reunionCount: countRole("reunion"),
    sharedTimeCount: countRole("shared-time"),
    supportCount: countRole("support"),
    recognitionCount: countRole("recognition"),
    repairCount: countRole("repair"),
    boundaryCount: countRole("boundary"),
    separationCount: countRole("separation"),
    partingCount: countRole("parting"),
    mutualCount: beats.filter((b) => b.alignment === "mutual").length,
    oneSidedCount:
      beats.filter((b) => b.alignment === "one-sided").length,
    uncertainCount:
      beats.filter((b) => b.alignment === "uncertain").length,
    differingCount:
      beats.filter((b) => b.alignment === "differing").length,
    shownVisibilityCount: shownVisibility.length,
    hintedVisibilityCount: hintedVisibility.length,
    withheldVisibilityCount: withheldVisibility.length,
    firstBeatIndex: firstBeat?.sectionIndex ?? null,
    lastBeatIndex: lastBeat?.sectionIndex ?? null,
    finalBeatRole: lastBeat?.role ?? null,
    firstEncounterIndex,
    firstMeetIndex: firstIndexOf(
      beats.filter((b) => b.role === "meet")),
    firstClosenessIndex,
    firstDisclosureIndex,
    firstConflictIndex,
    firstDistanceIndex,
    firstChoiceIndex: choiceIndex,
    firstChoicePosition,
    lastChoiceIndex: lastChoice?.sectionIndex ?? null,
    firstDecisionIndex: firstIndexOf(decisions),
    firstAgreementIndex: firstIndexOf(agreementsBeats),
    firstEchoIndex: firstIndexOf(echoes),
    choiceVisibility: firstChoice?.visibility ?? null,
    choiceAudience: firstChoice?.audience ?? null,
    choiceAlignment: firstChoice?.alignment ?? null,
    choiceWeight: firstChoice?.weight ?? null,
    targetChoicePosition: definition.targetChoicePosition,
    placementDelta: firstChoicePosition === null ||
        definition.targetChoicePosition === null ? null
      : round2(firstChoicePosition - definition.targetChoicePosition),
    meetToChoiceSections: spanBetween(firstEncounterIndex, choiceIndex),
    meetToChoiceShare: (() => {
      const span = spanBetween(firstEncounterIndex, choiceIndex);
      return span === null || sectionCount <= 1 ? null
        : round4(span / (sectionCount - 1));
    })(),
    meetToChoiceWords: wordsBetween(firstEncounterIndex, choiceIndex),
    meetToClosenessSections:
      spanBetween(firstEncounterIndex, firstClosenessIndex),
    closenessToChoiceSections:
      spanBetween(firstClosenessIndex, choiceIndex),
    conflictToRepairSections: spanBetween(
      firstConflictIndex, repairAfterConflict?.sectionIndex ?? null),
    firstRepairAtOrAfterConflictIndex:
      repairAfterConflict?.sectionIndex ?? null,
    distanceToReturnSections: spanBetween(
      firstDistanceIndex, returnAfterDistance?.sectionIndex ?? null),
    choiceToEchoSections: spanBetween(
      choiceIndex, echoAtOrAfterChoice?.sectionIndex ?? null),
    aftermathTailSections: choiceIndex === null ||
        lastBeat === null ? null
      : lastBeat.sectionIndex - choiceIndex,
    developmentBeforeChoiceCount: beforeChoice(development),
    developmentAfterChoiceCount: afterChoice(development),
    closenessBeforeChoiceCount: beforeChoice(closeness),
    closenessAfterChoiceCount: afterChoice(closeness),
    conflictBeforeChoiceCount: beforeChoice(conflicts),
    conflictAfterChoiceCount: afterChoice(conflicts),
    distanceBeforeChoiceCount: beforeChoice(distances),
    distanceAfterChoiceCount: afterChoice(distances),
    beatsBeforeChoice: beforeChoice(beats),
    beatsAfterChoice: afterChoice(beats),
    declaredBarrierIds: sortedIds(definition.declaredBarrierIds),
    placedBarrierIds: barrierSet.placedIds,
    unplacedDeclaredBarrierIds: barrierSet.unplacedDeclaredIds,
    undeclaredPlacedBarrierIds: barrierSet.undeclaredPlacedIds,
    barrierPlacementShare: barrierSet.placementShare,
    barriers: barrierSet.tracks,
    addressedBarrierIds: barrierSet.resolvedIds,
    unaddressedBarrierIds: barrierSet.unresolvedIds,
    declaredSharedThreadIds: sortedIds(definition.declaredSharedThreadIds),
    placedSharedThreadIds: threadSet.placedIds,
    unplacedDeclaredSharedThreadIds: threadSet.unplacedDeclaredIds,
    undeclaredPlacedSharedThreadIds: threadSet.undeclaredPlacedIds,
    sharedThreadPlacementShare: threadSet.placementShare,
    sharedThreads: threadSet.tracks,
    declaredQuestionIds: sortedIds(definition.declaredQuestionIds),
    placedQuestionIds: questionSet.placedIds,
    unplacedDeclaredQuestionIds: questionSet.unplacedDeclaredIds,
    undeclaredPlacedQuestionIds: questionSet.undeclaredPlacedIds,
    questionPlacementShare: questionSet.placementShare,
    questionEntities: questionSet.tracks,
    answeredQuestionIds: questionSet.resolvedIds,
    unansweredQuestionIds: questionSet.unresolvedIds,
    declaredAgreementIds: sortedIds(definition.declaredAgreementIds),
    placedAgreementIds: agreementSet.placedIds,
    unplacedDeclaredAgreementIds: agreementSet.unplacedDeclaredIds,
    undeclaredPlacedAgreementIds: agreementSet.undeclaredPlacedIds,
    agreementPlacementShare: agreementSet.placementShare,
    agreements: agreementSet.tracks,
    firstReaderShownIndex,
    firstReaderHintIndex: firstHint(reachesReader),
    firstCastShownIndex,
    firstCastHintIndex: firstHint(reachesCast),
    readerCastKnowledgeGap: firstReaderShownIndex === null ||
        firstCastShownIndex === null ? null
      : firstCastShownIndex - firstReaderShownIndex,
    readerShownBeatCount: beats.filter(
      (b) => reachesReader(b) && b.visibility === "shown").length,
    castShownBeatCount: beats.filter(
      (b) => reachesCast(b) && b.visibility === "shown").length,
    nobodyAudienceCount:
      beats.filter((b) => b.audience === "nobody").length,
    participants,
    togetherIndices,
    togetherSectionCount: togetherIndices.length,
    soloSectionCount,
    absentSectionCount,
    togetherGaps,
    longestTogetherGap: togetherGaps.length === 0 ? null
      : Math.max(...togetherGaps),
    meanTogetherGap: meanOf(togetherGaps),
    neverPresentParticipantIds: sortedIds(participants
      .filter((p) => p.presentCount === 0)
      .map((p) => p.participantId)),
    participantsAtChoiceIds: sortedIds(participants
      .filter((p) => p.presentAtChoice).map((p) => p.participantId)),
    knowledge,
    personCount: knowledge.length,
    declaredKnowerIds: sortedIds(definition.knowerIds),
    declaredUnawareIds: sortedIds(definition.unawareIds),
    confidantIds: sortedIds(definition.confidantIds),
    confidantsNotKnowersIds: sortedIds(
      [...confidantSet].filter((id) => !knowerSet.has(id))),
    knowerUnawareOverlapIds: sortedIds(
      [...knowerSet].filter((id) => unawareSet.has(id))),
    unawareWhoLearnIds: sortedIds(
      learnerIds.filter((id) => unawareSet.has(id))),
    unawareNeverLearnIds: sortedIds(
      [...unawareSet].filter((id) => !learnerIds.includes(id))),
    undeclaredLearnerIds: sortedIds(learnerIds.filter(
      (id) => !knowerSet.has(id) && !unawareSet.has(id))),
    knowersWhoLearnIds: sortedIds(
      learnerIds.filter((id) => knowerSet.has(id))),
    absentConfidantIds: sortedIds(knowledge
      .filter((k) => k.isConfidant && k.presentCount === 0 &&
        k.learnCount === 0)
      .map((k) => k.personId)),
    unawareParticipantIds: sortedIds(
      [...participantSet].filter((id) => unawareSet.has(id))),
    knowerParticipantIds: sortedIds(
      [...participantSet].filter((id) => knowerSet.has(id))),
    stillUnawareAfterDisclosureIds: stillUnawareAfter(firstDisclosureIndex),
    stillUnawareAfterChoiceIds: stillUnawareAfter(choiceIndex),
    declaredPresentBeatIds,
    beatPresentBeatIds,
    presentBeatIds,
    presentBeatLinkCount: presentBeatIds.length,
    presentLinkedBeatCount: presentLinked.length,
    presentLinkRoleCount: inGroup(ROMANCE_PRESENT_LINK_ROLES).length,
    presentLinksBeforeChoice: beforeChoice(presentLinked),
    presentLinksAtChoice: choiceIndex === null ? 0
      : presentLinked.filter(
          (b) => b.sectionIndex === choiceIndex).length,
    presentLinksAfterChoice: afterChoice(presentLinked),
    openAtChoiceQuestionIds,
    questionsCarriedPastChoiceIds: sortedIds(questions
      .filter((q) => q.openAtChoice && q.openAfterChoice)
      .map((q) => q.questionId)),
    declaredQuestionsAbsentAtChoiceIds: sortedIds(
      definition.declaredQuestionIds.filter(
        (id) => !openAtChoiceQuestionIds.includes(id))),
    undeclaredQuestionsAtChoiceIds: sortedIds(
      openAtChoiceQuestionIds.filter(
        (id) => !definition.declaredQuestionIds.includes(id))),
    questions,
    questionCount: questions.length,
    finalVisibility: lastVisibility,
    visibilityTransitions,
    segments,
    returns,
    runs,
    beatGaps,
    meanBeatGap: meanOf(beatGaps),
    medianBeatGap: medianOf([...beatGaps].sort((a, b) => a - b)),
    longestGap: beatGaps.length === 0 ? null
      : Math.max(...beatGaps) - 1,
    sectionsBeforeFirstBeat: firstBeat === null ? null
      : firstBeat.sectionIndex,
    sectionsAfterLastBeat: lastBeat === null ? null
      : sectionCount - 1 - lastBeat.sectionIndex,
    sectionsAfterChoice: choiceIndex === null ? null
      : sectionCount - 1 - choiceIndex,
    meanWeight: meanWeightOf(beats),
    maxWeight,
    heaviestBeatIndex: heaviest?.sectionIndex ?? null,
    heaviestBeatIsChoice: heaviest === null ? null
      : ROMANCE_CHOICE_ROLES.includes(heaviest.role),
    meanWeightBeforeChoice: choiceIndex === null ? null
      : meanWeightOf(beats.filter((b) => b.sectionIndex < choiceIndex)),
    meanWeightAfterChoice: choiceIndex === null ? null
      : meanWeightOf(beats.filter((b) => b.sectionIndex > choiceIndex)),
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

export interface RomanceSectionProfile {
  sectionId: string;
  sectionIndex: number;
  segment: RomanceSegmentId;
  beatCount: number;
  romanceIds: string[];
  encounterRomanceIds: string[];
  closenessRomanceIds: string[];
  disclosureRomanceIds: string[];
  conflictRomanceIds: string[];
  distanceRomanceIds: string[];
  /** Connections decided (boundary/choice/agreement) here. */
  choiceRomanceIds: string[];
  echoRomanceIds: string[];
  roleMix: RomanceMixEntry<RomanceBeatRole>[];
  visibilityMix: RomanceMixEntry<RomanceVisibility>[];
  audienceMix: RomanceMixEntry<RomanceAudience>[];
  alignmentMix: RomanceMixEntry<RomanceAlignment>[];
  meanWeight: number | null;
}

export type RomanceCooccurrenceRelation =
  "identical" | "subset" | "superset" | "overlap";

export interface RomanceCooccurrence {
  romanceAId: string;
  romanceBId: string;
  sharedSectionIds: string[];
  sharedCount: number;
  /** Shared sections / union of marked sections. */
  jaccard: number;
  /** Relation of A's marked-section set to B's. */
  relation: RomanceCooccurrenceRelation;
  /** Sections where both connections are decided — two choices
   *  landing in one scene, or one connection filed under two
   *  names. */
  choiceSharedSectionIds: string[];
  /** Sections where one connection is developing while the
   *  other is decided — one connection worked in the light of
   *  another's decision. */
  developmentChoiceSharedSectionIds: string[];
  /** Declared participants both connections share, sorted. A
   *  person declared in two records is recorded, never judged:
   *  the records may be sequential, concurrent, or alternative. */
  sharedParticipantIds: string[];
}

export interface RomanceConcentration {
  /** Shannon entropy (nats) over per-connection beat shares. */
  entropy: number;
  /** exp(entropy): the beat spread expressed as an equivalent
   *  number of evenly-beaten connections. */
  effectiveRomanceCount: number;
  topRomanceId: string | null;
  topShare: number;
  beatenRomanceCount: number;
}

export function romanceConcentration(
  tracks: readonly RomanceTrack[],
): RomanceConcentration {
  const beaten = tracks.filter((t) => t.beatCount > 0);
  const total = beaten.reduce((sum, t) => sum + t.beatCount, 0);
  if (total === 0) {
    return {
      entropy: 0, effectiveRomanceCount: 0, topRomanceId: null,
      topShare: 0, beatenRomanceCount: 0,
    };
  }
  let entropy = 0;
  let top = beaten[0] as RomanceTrack;
  for (const track of beaten) {
    const p = track.beatCount / total;
    entropy -= p * Math.log(p);
    if (track.beatCount > top.beatCount ||
        (track.beatCount === top.beatCount &&
          track.romanceId.localeCompare(top.romanceId) < 0)) {
      top = track;
    }
  }
  return {
    entropy: round4(entropy),
    effectiveRomanceCount: round2(Math.exp(entropy)),
    topRomanceId: top.romanceId,
    topShare: share(top.beatCount, total),
    beatenRomanceCount: beaten.length,
  };
}

export interface RomanceSpanStats {
  /** Connections with a measurable meet-to-choice span. */
  spannedCount: number;
  spans: number[];
  minSpan: number | null;
  medianSpan: number | null;
  maxSpan: number | null;
  meanSpan: number | null;
  meanSpanShare: number | null;
}

/** Spacing of first beats of one kind across the document.
 *  Gaps are section distances between successive first beats
 *  (0 = two connections reaching that beat in one section); the
 *  free runs include the stretches before the first and after
 *  the last. Used for first encounters, first closeness, and
 *  first choices alike, so the three rhythms are comparable. */
export interface RomanceSpacing {
  /** Connections with a placed first beat of this kind. */
  placedCount: number;
  /** First-beat section indices, ascending. */
  indices: number[];
  /** Distances between successive first beats, in order. */
  gaps: number[];
  minGap: number | null;
  medianGap: number | null;
  maxGap: number | null;
  meanGap: number | null;
  /** Pairs of connections whose first beats sit within the
   *  cluster threshold of each other. */
  clusteredPairs: {
    romanceAId: string; romanceBId: string; gap: number;
  }[];
  /** Longest stretch of sections carrying no first beat of this
   *  kind, counting the run before the first and after the
   *  last; the whole document when none is placed. */
  longestFreeRun: number;
  sectionsBeforeFirst: number | null;
  sectionsAfterLast: number | null;
}

function spacingOf(
  entries: readonly { romanceId: string; index: number }[],
  sectionCount: number,
  clusterWithin: number,
): RomanceSpacing {
  const sorted = [...entries].sort((a, b) =>
    a.index - b.index || a.romanceId.localeCompare(b.romanceId));
  const indices = sorted.map((e) => e.index);
  const gaps: number[] = [];
  for (let i = 1; i < indices.length; i += 1) {
    gaps.push((indices[i] as number) - (indices[i - 1] as number));
  }
  const clusteredPairs: RomanceSpacing["clusteredPairs"] = [];
  for (let i = 0; i < sorted.length; i += 1) {
    for (let j = i + 1; j < sorted.length; j += 1) {
      const gap = (sorted[j] as { index: number }).index -
        (sorted[i] as { index: number }).index;
      if (gap <= clusterWithin) {
        clusteredPairs.push({
          romanceAId: (sorted[i] as { romanceId: string }).romanceId,
          romanceBId: (sorted[j] as { romanceId: string }).romanceId,
          gap,
        });
      }
    }
  }
  const freeRuns: number[] = [];
  if (indices.length === 0) {
    freeRuns.push(sectionCount);
  } else {
    freeRuns.push(indices[0] as number);
    for (const gap of gaps) freeRuns.push(Math.max(0, gap - 1));
    freeRuns.push(sectionCount - 1 - (indices[indices.length - 1] as number));
  }
  return {
    placedCount: sorted.length,
    indices,
    gaps,
    minGap: gaps.length === 0 ? null : Math.min(...gaps),
    medianGap: medianOf([...gaps].sort((a, b) => a - b)),
    maxGap: gaps.length === 0 ? null : Math.max(...gaps),
    meanGap: meanOf(gaps),
    clusteredPairs,
    longestFreeRun: Math.max(0, ...freeRuns),
    sectionsBeforeFirst: indices[0] ?? null,
    sectionsAfterLast: indices.length === 0 ? null
      : sectionCount - 1 - (indices[indices.length - 1] as number),
  };
}

export interface RomanceAnalysis {
  romanceCount: number;
  activeRomanceCount: number;
  archivedRomanceCount: number;
  sectionCount: number;
  /** Beats that landed on a known connection and section. */
  beatCount: number;
  /** Beats dropped as dangling (unknown connection or section). */
  danglingBeatCount: number;
  taggedSectionCount: number;
  /** Tagged sections / document sections. */
  coverage: number;
  tracks: RomanceTrack[];
  sectionProfiles: RomanceSectionProfile[];
  /** Portfolio mixes. Kind/status/scope mixes count
   *  definitions; role, visibility, audience, and alignment
   *  mixes count beats; state, choice-shape, balance, spacing,
   *  visibility-class, and aftermath mixes count tracks. */
  roleMix: RomanceMixEntry<RomanceBeatRole>[];
  visibilityMix: RomanceMixEntry<RomanceVisibility>[];
  audienceMix: RomanceMixEntry<RomanceAudience>[];
  alignmentMix: RomanceMixEntry<RomanceAlignment>[];
  kindMix: RomanceMixEntry<RomanceKind>[];
  statusMix: RomanceMixEntry<RomanceStatus>[];
  scopeMix: RomanceMixEntry<RomanceScope>[];
  stateMix: RomanceMixEntry<RomanceDerivedState>[];
  choiceShapeMix: RomanceMixEntry<RomanceChoiceShape>[];
  balanceMix: RomanceMixEntry<RomanceBalance>[];
  spacingMix: RomanceMixEntry<RomanceSpacingClass>[];
  visibilityClassMix: RomanceMixEntry<RomanceVisibilityClass>[];
  aftermathMix: RomanceMixEntry<RomanceAftermath>[];
  /** Opening/middle/closing totals across every connection. */
  segmentTotals: RomanceSegmentProfile[];
  spanStats: RomanceSpanStats;
  /** Spacing of first encounters / first closeness / first
   *  choices across the portfolio. */
  encounterSpacing: RomanceSpacing;
  closenessSpacing: RomanceSpacing;
  choiceSpacing: RomanceSpacing;
  concentration: RomanceConcentration;
  cooccurrence: RomanceCooccurrence[];
  /** Decided in the beats, any declared status. */
  decidedRomanceIds: string[];
  developingRomanceIds: string[];
  encounterOnlyRomanceIds: string[];
  /** Beaten but with no choice recorded. */
  undecidedRomanceIds: string[];
  /** Declared open-ended or ended, whatever their beats say. */
  declaredOpenEndedRomanceIds: string[];
  declaredEndedRomanceIds: string[];
  /** Choice in the final section. */
  terminalRomanceIds: string[];
  /** Decided with no beat after the choice. */
  unabsorbedRomanceIds: string[];
  /** Shown to the reader, never shown to the cast. */
  readerOnlyRomanceIds: string[];
  /** Shown to the cast, never shown to the reader. */
  castOnlyRomanceIds: string[];
  /** At least one placed barrier. */
  barrierRomanceIds: string[];
  /** At least one barrier never addressed. */
  unaddressedBarrierRomanceIds: string[];
  /** At least one repair beat. */
  repairRomanceIds: string[];
  /** Conflict on the page, no repair tagged. */
  conflictWithoutRepairRomanceIds: string[];
  /** At least one question open at the choice, as tagged. */
  openQuestionAtChoiceRomanceIds: string[];
  /** No present-beat link and no choice/agreement beat. */
  noPresentLinkRomanceIds: string[];
  /** Connections whose participants are never tagged together. */
  neverTogetherRomanceIds: string[];
  /** Connections with at least one beat in the final section. */
  finalSectionRomanceIds: string[];
  /** Earliest / latest first-choice section across the
   *  portfolio; null when nothing has been decided. */
  firstChoiceIndex: number | null;
  lastChoiceIndex: number | null;
  notes: RomanceDepthNote[];
}

export function analyzeRomances(
  definitions: readonly RomanceDefinition[],
  beats: readonly RomanceBeat[],
  sections: readonly RomanceSectionRef[],
  options: AnalyzeRomancesOptions = {},
): RomanceAnalysis {
  const returnAbsent = cleanThreshold(
    options.returnAbsentSections,
    DEFAULT_ROMANCE_RETURN_ABSENT_SECTIONS);
  const dormantAfter = cleanThreshold(
    options.dormantSections, DEFAULT_ROMANCE_DORMANT_SECTIONS);
  const clusterWithin = cleanThreshold(
    options.choiceClusterSections,
    DEFAULT_ROMANCE_CHOICE_CLUSTER_SECTIONS);
  const sectionIndex = new Map(sections.map((s, i) => [s.id, i]));
  const romanceIds = new Set(definitions.map((d) => d.id));
  const placedByRomance = new Map<string, RomancePlacedBeat[]>();
  const notes: RomanceDepthNote[] = [];
  let danglingBeatCount = 0;
  const seenKeys = new Set<string>();
  for (const beat of beats) {
    const index = sectionIndex.get(beat.sectionId);
    if (index === undefined || !romanceIds.has(beat.romanceId)) {
      danglingBeatCount += 1;
      continue;
    }
    const key = romanceBeatKey(beat.romanceId, beat.sectionId, beat.role);
    if (seenKeys.has(key)) {
      danglingBeatCount += 1;
      continue;
    }
    seenKeys.add(key);
    const placed: RomancePlacedBeat = {
      ...beat,
      sectionIndex: index,
      segment: romanceSegmentOf(index, sections.length),
    };
    const list = placedByRomance.get(beat.romanceId) ?? [];
    list.push(placed);
    placedByRomance.set(beat.romanceId, list);
  }
  if (danglingBeatCount > 0) {
    notes.push({
      code: "dangling-beats",
      severity: "warn",
      message: `${danglingBeatCount} beat(s) point at an unknown connection or section, or duplicate an earlier beat, and were not placed.`,
      refId: null,
    });
  }
  const tracks = definitions.map((definition) => buildTrack(
    definition, placedByRomance.get(definition.id) ?? [],
    sections, returnAbsent, dormantAfter));
  const allBeats = tracks.flatMap((t) => t.beats);
  const taggedIndices = new Set(allBeats.map((b) => b.sectionIndex));

  const sectionProfiles: RomanceSectionProfile[] = sections.map(
    (section, index) => {
      const here = allBeats.filter((b) => b.sectionIndex === index);
      const idsFor = (group: readonly RomanceBeatRole[]): string[] =>
        sortedIds(here.filter((b) => group.includes(b.role))
          .map((b) => b.romanceId));
      return {
        sectionId: section.id,
        sectionIndex: index,
        segment: romanceSegmentOf(index, sections.length),
        beatCount: here.length,
        romanceIds: sortedIds(here.map((b) => b.romanceId)),
        encounterRomanceIds: idsFor(ROMANCE_ENCOUNTER_ROLES),
        closenessRomanceIds: idsFor(ROMANCE_CLOSENESS_ROLES),
        disclosureRomanceIds: idsFor(ROMANCE_DISCLOSURE_ROLES),
        conflictRomanceIds: idsFor(ROMANCE_CONFLICT_ROLES),
        distanceRomanceIds: idsFor(ROMANCE_DISTANCE_ROLES),
        choiceRomanceIds: idsFor(ROMANCE_CHOICE_ROLES),
        echoRomanceIds: idsFor(ROMANCE_AFTERMATH_ROLES),
        roleMix: mixOf(here.map((b) => b.role), ROMANCE_BEAT_ROLES),
        visibilityMix: mixOf(
          here.map((b) => b.visibility), ROMANCE_VISIBILITIES),
        audienceMix: mixOf(
          here.map((b) => b.audience), ROMANCE_AUDIENCES),
        alignmentMix: mixOf(
          here.map((b) => b.alignment), ROMANCE_ALIGNMENTS),
        meanWeight: here.length === 0 ? null
          : round2(here.reduce((sum, b) => sum + b.weight, 0) /
              here.length),
      };
    });

  const segmentTotals: RomanceSegmentProfile[] = ROMANCE_SEGMENTS.map(
    (segment) => {
      const profiles = tracks.map(
        (t) => t.segments.find((s) => s.segment === segment) as
          RomanceSegmentProfile);
      const total = (
        pick: (p: RomanceSegmentProfile) => number,
      ): number => profiles.reduce((acc, p) => acc + pick(p), 0);
      return {
        segment,
        beatCount: total((p) => p.beatCount),
        encounterCount: total((p) => p.encounterCount),
        closenessCount: total((p) => p.closenessCount),
        disclosureCount: total((p) => p.disclosureCount),
        conflictCount: total((p) => p.conflictCount),
        distanceCount: total((p) => p.distanceCount),
        choiceCount: total((p) => p.choiceCount),
        echoCount: total((p) => p.echoCount),
      };
    });

  const cooccurrence: RomanceCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i += 1) {
    for (let j = i + 1; j < tracks.length; j += 1) {
      const a = tracks[i] as RomanceTrack;
      const b = tracks[j] as RomanceTrack;
      const aSections = new Set(a.beats.map((x) => x.sectionIndex));
      const bSections = new Set(b.beats.map((x) => x.sectionIndex));
      const shared = [...aSections].filter((x) => bSections.has(x))
        .sort((x, y) => x - y);
      if (shared.length === 0) continue;
      const union = new Set([...aSections, ...bSections]);
      const relation: RomanceCooccurrenceRelation =
        aSections.size === bSections.size &&
          shared.length === aSections.size ? "identical"
        : shared.length === aSections.size ? "subset"
        : shared.length === bSections.size ? "superset"
        : "overlap";
      const sectionIdsAt = (indices: number[]): string[] =>
        indices.map((index) => sections[index]?.id ?? "")
          .filter((id) => id.length > 0);
      const aChoice = new Set(a.beats
        .filter((x) => ROMANCE_CHOICE_ROLES.includes(x.role))
        .map((x) => x.sectionIndex));
      const bChoice = new Set(b.beats
        .filter((x) => ROMANCE_CHOICE_ROLES.includes(x.role))
        .map((x) => x.sectionIndex));
      const aDev = new Set(a.beats
        .filter((x) => ROMANCE_DEVELOPMENT_ROLES.includes(x.role))
        .map((x) => x.sectionIndex));
      const bDev = new Set(b.beats
        .filter((x) => ROMANCE_DEVELOPMENT_ROLES.includes(x.role))
        .map((x) => x.sectionIndex));
      cooccurrence.push({
        romanceAId: a.romanceId,
        romanceBId: b.romanceId,
        sharedSectionIds: sectionIdsAt(shared),
        sharedCount: shared.length,
        jaccard: share(shared.length, union.size),
        relation,
        choiceSharedSectionIds: sectionIdsAt(
          shared.filter((x) => aChoice.has(x) && bChoice.has(x))),
        developmentChoiceSharedSectionIds: sectionIdsAt(shared.filter(
          (x) => (aDev.has(x) && bChoice.has(x)) ||
            (bDev.has(x) && aChoice.has(x)))),
        sharedParticipantIds: sortedIds(a.participantIds.filter(
          (id) => b.participantIds.includes(id))),
      });
    }
  }
  cooccurrence.sort((x, y) => y.sharedCount - x.sharedCount ||
    x.romanceAId.localeCompare(y.romanceAId) ||
    x.romanceBId.localeCompare(y.romanceBId));

  const spans = tracks
    .map((t) => t.meetToChoiceSections)
    .filter((s): s is number => s !== null)
    .sort((a, b) => a - b);
  const spanShares = tracks
    .map((t) => t.meetToChoiceShare)
    .filter((s): s is number => s !== null);
  const spacingEntries = (
    pick: (t: RomanceTrack) => number | null,
  ): { romanceId: string; index: number }[] => tracks.flatMap((t) => {
    const index = pick(t);
    return index === null ? [] : [{ romanceId: t.romanceId, index }];
  });
  const idsWhere = (pick: (t: RomanceTrack) => boolean): string[] =>
    sortedIds(tracks.filter(pick).map((t) => t.romanceId));
  const choiceIndices = tracks
    .map((t) => t.firstChoiceIndex)
    .filter((s): s is number => s !== null);

  for (const track of tracks) notes.push(...track.notes);

  return {
    romanceCount: definitions.length,
    activeRomanceCount: definitions.filter((d) => !d.archived).length,
    archivedRomanceCount: definitions.filter((d) => d.archived).length,
    sectionCount: sections.length,
    beatCount: allBeats.length,
    danglingBeatCount,
    taggedSectionCount: taggedIndices.size,
    coverage: share(taggedIndices.size, sections.length),
    tracks,
    sectionProfiles,
    roleMix: mixOf(allBeats.map((b) => b.role), ROMANCE_BEAT_ROLES),
    visibilityMix: mixOf(
      allBeats.map((b) => b.visibility), ROMANCE_VISIBILITIES),
    audienceMix: mixOf(allBeats.map((b) => b.audience), ROMANCE_AUDIENCES),
    alignmentMix: mixOf(
      allBeats.map((b) => b.alignment), ROMANCE_ALIGNMENTS),
    kindMix: mixOf(definitions.map((d) => d.kind), ROMANCE_KINDS),
    statusMix: mixOf(definitions.map((d) => d.status), ROMANCE_STATUSES),
    scopeMix: mixOf(definitions.map((d) => d.scope), ROMANCE_SCOPES),
    stateMix: mixOf(tracks.map((t) => t.state), ROMANCE_DERIVED_STATES),
    choiceShapeMix: mixOf(
      tracks.map((t) => t.choiceShape), ROMANCE_CHOICE_SHAPES),
    balanceMix: mixOf(tracks.map((t) => t.balance), ROMANCE_BALANCES),
    spacingMix: mixOf(
      tracks.map((t) => t.spacingClass), ROMANCE_SPACING_CLASSES),
    visibilityClassMix: mixOf(
      tracks.map((t) => t.visibilityClass),
      ROMANCE_VISIBILITY_CLASSES),
    aftermathMix: mixOf(tracks.map((t) => t.aftermath), ROMANCE_AFTERMATHS),
    segmentTotals,
    spanStats: {
      spannedCount: spans.length,
      spans,
      minSpan: spans[0] ?? null,
      medianSpan: medianOf(spans),
      maxSpan: spans[spans.length - 1] ?? null,
      meanSpan: meanOf(spans),
      meanSpanShare: spanShares.length === 0 ? null
        : round4(spanShares.reduce((sum, s) => sum + s, 0) /
            spanShares.length),
    },
    encounterSpacing: spacingOf(
      spacingEntries((t) => t.firstEncounterIndex),
      sections.length, clusterWithin),
    closenessSpacing: spacingOf(
      spacingEntries((t) => t.firstClosenessIndex),
      sections.length, clusterWithin),
    choiceSpacing: spacingOf(
      spacingEntries((t) => t.firstChoiceIndex),
      sections.length, clusterWithin),
    concentration: romanceConcentration(tracks),
    cooccurrence,
    decidedRomanceIds: idsWhere((t) => isDecided(t.state)),
    developingRomanceIds: idsWhere((t) => t.state === "developing"),
    encounterOnlyRomanceIds: idsWhere((t) => t.state === "encounter-only"),
    undecidedRomanceIds: idsWhere(
      (t) => t.beatCount > 0 && t.choiceCount === 0),
    declaredOpenEndedRomanceIds: idsWhere(
      (t) => t.declaredStatus === "open-ended"),
    declaredEndedRomanceIds: idsWhere(
      (t) => t.declaredStatus === "ended"),
    terminalRomanceIds: idsWhere((t) => t.choiceShape === "terminal"),
    unabsorbedRomanceIds: idsWhere((t) => t.aftermath === "unabsorbed"),
    readerOnlyRomanceIds: idsWhere((t) =>
      t.firstReaderShownIndex !== null && t.firstCastShownIndex === null),
    castOnlyRomanceIds: idsWhere((t) =>
      t.firstCastShownIndex !== null && t.firstReaderShownIndex === null),
    barrierRomanceIds: idsWhere((t) => t.placedBarrierIds.length > 0),
    unaddressedBarrierRomanceIds: idsWhere(
      (t) => t.unaddressedBarrierIds.length > 0 &&
        t.placedBarrierIds.length > 0),
    repairRomanceIds: idsWhere((t) => t.repairCount > 0),
    conflictWithoutRepairRomanceIds: idsWhere(
      (t) => t.conflictCount > 0 && t.repairCount === 0),
    openQuestionAtChoiceRomanceIds: idsWhere(
      (t) => t.openAtChoiceQuestionIds.length > 0),
    noPresentLinkRomanceIds: idsWhere((t) => t.beatCount > 0 &&
      t.presentBeatLinkCount === 0 && t.presentLinkRoleCount === 0),
    neverTogetherRomanceIds: idsWhere((t) => t.beatCount > 0 &&
      t.participantCount >= 2 && t.togetherSectionCount === 0),
    finalSectionRomanceIds: idsWhere((t) =>
      sections.length > 0 && t.lastBeatIndex === sections.length - 1),
    firstChoiceIndex: choiceIndices.length === 0 ? null
      : Math.min(...choiceIndices),
    lastChoiceIndex: choiceIndices.length === 0 ? null
      : Math.max(...choiceIndices),
    notes,
  };
}

export function romanceTrackFor(
  analysis: RomanceAnalysis,
  romanceId: string,
): RomanceTrack | null {
  return analysis.tracks.find((t) => t.romanceId === romanceId) ?? null;
}

export type RomanceGroupBy =
  "kind" | "status" | "scope" | "chapter" | "sectionKind";

export interface RomanceGroupProfile {
  key: string;
  /** Connections in the group (definition-attribute groupings)
   *  or distinct connections beaten in the group's sections
   *  (chapter/sectionKind). */
  romanceCount: number;
  sectionCount: number;
  beatCount: number;
  encounterCount: number;
  closenessCount: number;
  disclosureCount: number;
  conflictCount: number;
  distanceCount: number;
  choiceCount: number;
  echoCount: number;
  decidedCount: number;
  openEndedCount: number;
  endedCount: number;
  meanMeetToChoiceSpan: number | null;
}

export function romanceGroupProfiles(
  definitions: readonly RomanceDefinition[],
  beats: readonly RomanceBeat[],
  sections: readonly RomanceSectionRef[],
  by: RomanceGroupBy,
): RomanceGroupProfile[] {
  const analysis = analyzeRomances(definitions, beats, sections);
  const groups = new Map<string, {
    romanceIds: Set<string>;
    sectionIds: Set<string>;
    beats: RomancePlacedBeat[];
    tracks: RomanceTrack[];
  }>();
  const groupFor = (key: string) => {
    let group = groups.get(key);
    if (!group) {
      group = {
        romanceIds: new Set(), sectionIds: new Set(),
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
        group.romanceIds.add(track.romanceId);
        keysTouched.add(key);
      }
      for (const key of keysTouched) groupFor(key).tracks.push(track);
    }
  } else {
    const keyOf = (definition: RomanceDefinition): string =>
      by === "kind" ? definition.kind
      : by === "status" ? definition.status
      : definition.scope;
    const trackById = new Map(
      analysis.tracks.map((t) => [t.romanceId, t]));
    for (const definition of definitions) {
      const group = groupFor(keyOf(definition));
      group.romanceIds.add(definition.id);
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
        .map((t) => t.meetToChoiceSections)
        .filter((s): s is number => s !== null);
      const countIn = (roles: readonly RomanceBeatRole[]) =>
        group.beats.filter((b) => roles.includes(b.role)).length;
      return {
        key,
        romanceCount: group.romanceIds.size,
        sectionCount: group.sectionIds.size,
        beatCount: group.beats.length,
        encounterCount: countIn(ROMANCE_ENCOUNTER_ROLES),
        closenessCount: countIn(ROMANCE_CLOSENESS_ROLES),
        disclosureCount: countIn(ROMANCE_DISCLOSURE_ROLES),
        conflictCount: countIn(ROMANCE_CONFLICT_ROLES),
        distanceCount: countIn(ROMANCE_DISTANCE_ROLES),
        choiceCount: countIn(ROMANCE_CHOICE_ROLES),
        echoCount: countIn(ROMANCE_AFTERMATH_ROLES),
        decidedCount: group.tracks.filter(
          (t) => isDecided(t.state)).length,
        openEndedCount: group.tracks.filter(
          (t) => t.declaredStatus === "open-ended").length,
        endedCount: group.tracks.filter(
          (t) => t.declaredStatus === "ended").length,
        meanMeetToChoiceSpan: spans.length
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

export interface RomanceDepthInput {
  definitions: readonly RomanceDefinition[];
  beats: readonly RomanceBeat[];
  sections: readonly RomanceSectionRef[];
  options?: AnalyzeRomancesOptions;
}

export interface RomanceDepthReport {
  headline: {
    romanceCount: number;
    activeRomanceCount: number;
    sectionCount: number;
    beatCount: number;
    taggedSectionCount: number;
    coverage: number;
    decidedCount: number;
    developingCount: number;
    encounterOnlyCount: number;
    undecidedCount: number;
    declaredOpenEndedCount: number;
    declaredEndedCount: number;
    terminalCount: number;
    unabsorbedCount: number;
    readerOnlyCount: number;
    castOnlyCount: number;
    barrierCount: number;
    unaddressedBarrierCount: number;
    conflictWithoutRepairCount: number;
    openQuestionAtChoiceCount: number;
    neverTogetherCount: number;
    medianMeetToChoiceSpan: number | null;
    medianEncounterGap: number | null;
    medianClosenessGap: number | null;
    medianChoiceGap: number | null;
    longestChoiceFreeRun: number;
    sectionsAfterLastChoice: number | null;
    topRomanceId: string | null;
    topShare: number;
    effectiveRomanceCount: number;
  };
  analysis: RomanceAnalysis;
  byKind: RomanceGroupProfile[];
  byStatus: RomanceGroupProfile[];
  byChapter: RomanceGroupProfile[];
  notes: RomanceDepthNote[];
}

export function buildRomanceDepthReport(
  input: RomanceDepthInput,
): RomanceDepthReport {
  const analysis = analyzeRomances(
    input.definitions, input.beats, input.sections, input.options ?? {});
  return {
    headline: {
      romanceCount: analysis.romanceCount,
      activeRomanceCount: analysis.activeRomanceCount,
      sectionCount: analysis.sectionCount,
      beatCount: analysis.beatCount,
      taggedSectionCount: analysis.taggedSectionCount,
      coverage: analysis.coverage,
      decidedCount: analysis.decidedRomanceIds.length,
      developingCount: analysis.developingRomanceIds.length,
      encounterOnlyCount: analysis.encounterOnlyRomanceIds.length,
      undecidedCount: analysis.undecidedRomanceIds.length,
      declaredOpenEndedCount:
        analysis.declaredOpenEndedRomanceIds.length,
      declaredEndedCount: analysis.declaredEndedRomanceIds.length,
      terminalCount: analysis.terminalRomanceIds.length,
      unabsorbedCount: analysis.unabsorbedRomanceIds.length,
      readerOnlyCount: analysis.readerOnlyRomanceIds.length,
      castOnlyCount: analysis.castOnlyRomanceIds.length,
      barrierCount: analysis.barrierRomanceIds.length,
      unaddressedBarrierCount:
        analysis.unaddressedBarrierRomanceIds.length,
      conflictWithoutRepairCount:
        analysis.conflictWithoutRepairRomanceIds.length,
      openQuestionAtChoiceCount:
        analysis.openQuestionAtChoiceRomanceIds.length,
      neverTogetherCount: analysis.neverTogetherRomanceIds.length,
      medianMeetToChoiceSpan: analysis.spanStats.medianSpan,
      medianEncounterGap: analysis.encounterSpacing.medianGap,
      medianClosenessGap: analysis.closenessSpacing.medianGap,
      medianChoiceGap: analysis.choiceSpacing.medianGap,
      longestChoiceFreeRun: analysis.choiceSpacing.longestFreeRun,
      sectionsAfterLastChoice:
        analysis.choiceSpacing.sectionsAfterLast,
      topRomanceId: analysis.concentration.topRomanceId,
      topShare: analysis.concentration.topShare,
      effectiveRomanceCount:
        analysis.concentration.effectiveRomanceCount,
    },
    analysis,
    byKind: romanceGroupProfiles(
      input.definitions, input.beats, input.sections, "kind"),
    byStatus: romanceGroupProfiles(
      input.definitions, input.beats, input.sections, "status"),
    byChapter: romanceGroupProfiles(
      input.definitions, input.beats, input.sections, "chapter"),
    notes: analysis.notes,
  };
}

/* ------------------------------------------------------------------ */
/* Snapshot comparison                                                 */
/* ------------------------------------------------------------------ */

export interface RomanceTrackDelta {
  romanceId: string;
  name: string;
  beatCountBefore: number;
  beatCountAfter: number;
  beatCountDelta: number;
  stateBefore: RomanceDerivedState;
  stateAfter: RomanceDerivedState;
  stateChanged: boolean;
  choiceShapeBefore: RomanceChoiceShape;
  choiceShapeAfter: RomanceChoiceShape;
  choiceShapeChanged: boolean;
  balanceBefore: RomanceBalance;
  balanceAfter: RomanceBalance;
  balanceChanged: boolean;
  spacingBefore: RomanceSpacingClass;
  spacingAfter: RomanceSpacingClass;
  spacingChanged: boolean;
  visibilityClassBefore: RomanceVisibilityClass;
  visibilityClassAfter: RomanceVisibilityClass;
  visibilityClassChanged: boolean;
  aftermathBefore: RomanceAftermath;
  aftermathAfter: RomanceAftermath;
  aftermathChanged: boolean;
  statusBefore: RomanceStatus;
  statusAfter: RomanceStatus;
  statusChanged: boolean;
  meetToChoiceBefore: number | null;
  meetToChoiceAfter: number | null;
  firstChoiceBefore: number | null;
  firstChoiceAfter: number | null;
  togetherSectionsBefore: number;
  togetherSectionsAfter: number;
}

export interface RomanceAnalysisComparison {
  /** Connections present in both snapshots, largest absolute
   *  beat change first. */
  deltas: RomanceTrackDelta[];
  addedRomanceIds: string[];
  removedRomanceIds: string[];
  sectionCountBefore: number;
  sectionCountAfter: number;
  coverageBefore: number;
  coverageAfter: number;
  beatCountBefore: number;
  beatCountAfter: number;
  decidedCountBefore: number;
  decidedCountAfter: number;
  undecidedCountBefore: number;
  undecidedCountAfter: number;
}

/** Compare two analyses (e.g. before/after a revision pass, or
 *  the draft where the connection was left open instead). Pure
 *  arithmetic on the derivations; neither snapshot is the
 *  standard, and a choice appearing or disappearing between
 *  snapshots is recorded, never graded. */
export function compareRomanceAnalyses(
  before: RomanceAnalysis,
  after: RomanceAnalysis,
): RomanceAnalysisComparison {
  const beforeById = new Map(
    before.tracks.map((t) => [t.romanceId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.romanceId, t]));
  const deltas: RomanceTrackDelta[] = [];
  for (const [romanceId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(romanceId);
    if (!beforeTrack) continue;
    deltas.push({
      romanceId,
      name: afterTrack.name,
      beatCountBefore: beforeTrack.beatCount,
      beatCountAfter: afterTrack.beatCount,
      beatCountDelta: afterTrack.beatCount - beforeTrack.beatCount,
      stateBefore: beforeTrack.state,
      stateAfter: afterTrack.state,
      stateChanged: beforeTrack.state !== afterTrack.state,
      choiceShapeBefore: beforeTrack.choiceShape,
      choiceShapeAfter: afterTrack.choiceShape,
      choiceShapeChanged:
        beforeTrack.choiceShape !== afterTrack.choiceShape,
      balanceBefore: beforeTrack.balance,
      balanceAfter: afterTrack.balance,
      balanceChanged: beforeTrack.balance !== afterTrack.balance,
      spacingBefore: beforeTrack.spacingClass,
      spacingAfter: afterTrack.spacingClass,
      spacingChanged: beforeTrack.spacingClass !== afterTrack.spacingClass,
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
      meetToChoiceBefore: beforeTrack.meetToChoiceSections,
      meetToChoiceAfter: afterTrack.meetToChoiceSections,
      firstChoiceBefore: beforeTrack.firstChoiceIndex,
      firstChoiceAfter: afterTrack.firstChoiceIndex,
      togetherSectionsBefore: beforeTrack.togetherSectionCount,
      togetherSectionsAfter: afterTrack.togetherSectionCount,
    });
  }
  deltas.sort((a, b) =>
    Math.abs(b.beatCountDelta) - Math.abs(a.beatCountDelta) ||
    a.romanceId.localeCompare(b.romanceId));
  return {
    deltas,
    addedRomanceIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedRomanceIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    sectionCountBefore: before.sectionCount,
    sectionCountAfter: after.sectionCount,
    coverageBefore: before.coverage,
    coverageAfter: after.coverage,
    beatCountBefore: before.beatCount,
    beatCountAfter: after.beatCount,
    decidedCountBefore: before.decidedRomanceIds.length,
    decidedCountAfter: after.decidedRomanceIds.length,
    undecidedCountBefore: before.undecidedRomanceIds.length,
    undecidedCountAfter: after.undecidedRomanceIds.length,
  };
}
