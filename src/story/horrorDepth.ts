// VersoPad wave30 lane3 — horror depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like romanceDepth.ts / mysteryDepth.ts /
// revealDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists dread/threat
// definitions and beats and owns undo; views render derivations.
//
// A horror record here is a writer-declared DREAD or THREAT: what
// the writer says is feared, what they say the threat is (which
// may be unknown, rumoured, or never confirmed in the draft), the
// rules and limits they declare for it, its declared signs, the
// refuges and costs they declare around it, who is threatened, who
// knows, who does not, who doubts, who protects, how and to whom
// any confrontation is meant to arrive, and where in the document
// they mean it to land. Writer-tagged beats record where the dread
// actually appears in the draft: unease, signs, warnings, disbelief,
// isolation, sightings, pursuit, near misses, harm, refuge,
// learning a rule, escalation, confrontation, escape, containment,
// repelling, aftermath, and echo. Each beat also records, as the
// writer judges it, how visible the material is (shown / hinted /
// withheld / misread / ambiguous), whom it reaches (reader, cast,
// both, nobody), how certain it is filed as being (confirmed /
// rumoured / doubted / denied / ambiguous), which declared signs /
// rules / refuges / costs it touches, which rules are learned or
// broken there, which costs are paid, who is present, who is
// threatened, who learns, who is still unaware, which signs are
// still open in that section, and which present beats it touches.
//
// Nothing is inferred from manuscript text: a threat exists here
// because the writer declared it, not because a scene reads dark;
// a sign is a sign because the writer declared or tagged it, not
// because an object looks ominous; nobody "knows the rules" here
// unless the writer declared or tagged them as knowing; a refuge
// is safe only in the writer's filing, never by this module's
// judgement; and whether the threat is real, supernatural,
// imagined, or explained away is whatever the writer filed — this
// module never settles it. Evidence snippets are stored as given
// and never scanned. Declared-but-never-placed signs and
// placed-but-never-declared refuges are reported side by side,
// neither record overwriting the other.
//
// Deliberately distinct from its neighbours:
//   - mysteryDepth.ts tracks a question under investigation. A
//     threat may carry a question (what is it, what are its
//     rules); here the dread and its beats are the record, there
//     the investigation (linkedMysteryIds).
//   - revealDepth.ts tracks withheld knowledge in general. Who
//     knows the rules is one case of it, filed here against the
//     threat it concerns (linkedRevealIds).
//   - conflictDepth.ts tracks oppositions. A confrontation here
//     is filed by what it faces, there by the opposition it
//     drives (linkedConflictIds).
//   - climaxDepth.ts tracks declared peaks. A confrontation may
//     land on one; the dread and the peak are different records
//     (linkedClimaxIds).
//   - settingDepth.ts tracks place. A haunted place is filed
//     here by the dread attached to it, there as a setting
//     (linkedSettingIds).
//
// Descriptive, never graded, and deliberately no composite
// "horror score", no scare rating, and no verdict on whether a
// threat should be shown, explained, survived, or resolved: dread
// with no contact, contact in the first section, a refuge that is
// never used, rules never learned, harm with no confrontation, a
// confrontation with no aftermath, and a threat deliberately left
// unresolved are all structures. Each record gets separate,
// inspectable derivations — declared shape, beat roles,
// declared-versus-placed signs / rules / refuges / costs, rules
// learned and broken, costs paid, who knows and who learns when,
// dread-to-contact and contact-to-resolution spans, resolution
// placement against the writer's own target, dread/contact/
// pressure/respite balance, visibility balance, signs open at the
// resolution and carried past it, gaps and runs — and the
// portfolio gets kind/status/scope mixes, dread / contact /
// resolution spacing, segment balance, co-occurrence, and
// concentration. No shape is presented as better than another;
// "resolved" and "deliberately unresolved" are the writer's
// filing decisions, not verdicts this module reaches.
//
// Heuristics, stated plainly: beat roles fall into dread /
// contact / pressure / respite / knowledge / resolution /
// aftermath groups (see HORROR_DREAD_ROLES and friends) and the
// derived state is read off which groups are present; resolution
// shape names the third of the document the first resolution beat
// (confrontation, escape, containment, or repelling) falls in,
// with the final section called terminal; balance, spacing,
// visibility, and aftermath classes use documented thresholds
// over beat counts and section spans (see classifyHorrorBalance /
// classifyHorrorSpacing / classifyHorrorVisibility /
// classifyHorrorAftermath); dread, contact, and resolution
// spacing are the section distances between successive records'
// first beats of that kind; segment balance splits sections into
// opening/middle/closing thirds by count; concentration is
// Shannon entropy over beat shares with the effective record
// count exp(H) beside it; word spans are reported only when
// every section carries a word count, so a partial count never
// silently reweights the document. A beat is counted as the
// reader (or cast) being shown material only when its declared
// audience includes them AND its visibility is shown; hinted or
// ambiguous beats reaching an audience are counted separately as
// hints to that audience, never upgraded to knowledge, and
// misread material is never counted as shown. Visibility,
// audience, certainty, and weight are writer judgements recorded
// per beat, never measured from the text. Section order is the
// order the caller supplies (draft order); a confrontation before
// any sign, harm before a sighting, and an echo before the dread
// is seeded are described as exactly that, since a cold open, a
// threat that predates the document, and a return the reader is
// trusted to file may all intend it.
//
// PRIVACY: same limit as codex.ts — callers must not compute or
// store horror data for locked private documents.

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

export interface HorrorDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Horror record/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies (descriptive catalogs)                                 */
/* ------------------------------------------------------------------ */

export interface HorrorVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** What form of dread/threat is declared. Closed vocabulary so
 *  mixes are comparable; "unknown" and "unspecified" are
 *  legitimate declarations, not missing ones — a threat whose
 *  nature is never settled is a complete design. No kind ranks
 *  above another, and none asserts the threat is real. */
export const HORROR_KINDS = [
  "presence", "creature", "person", "place", "curse",
  "contagion", "environment", "body", "memory", "system",
  "unknown", "unspecified",
] as const;
export type HorrorKind = (typeof HORROR_KINDS)[number];

export const HORROR_KIND_DEFS: readonly HorrorVocabDef<HorrorKind>[] = [
  { id: "presence", name: "Presence", description: "Something felt, sensed, or half-seen; its form is not the point, or not yet given." },
  { id: "creature", name: "Creature", description: "A being with a body or habits of its own, as the writer declares it." },
  { id: "person", name: "Person", description: "A human threat: a stalker, a keeper of the house, someone the dread has a face for." },
  { id: "place", name: "Place", description: "The dread belongs to a location — a house, a road, a room that should stay shut." },
  { id: "curse", name: "Curse", description: "A condition laid on a person, family, or object, with declared terms for how it works or lifts." },
  { id: "contagion", name: "Contagion", description: "Something that spreads — illness, influence, a pattern passing from person to person." },
  { id: "environment", name: "Environment", description: "The world itself as threat: weather, darkness, water, a landscape that does not forgive." },
  { id: "body", name: "Body", description: "Dread located in a body: transformation, decay, a sense that cannot be trusted." },
  { id: "memory", name: "Memory", description: "The past as threat: what happened here, what was done, what keeps returning." },
  { id: "system", name: "System", description: "An institution, ritual, machine, or set of rules whose working is the dread." },
  { id: "unknown", name: "Unknown", description: "The writer declares the nature unsettled — by design, or not yet decided." },
  { id: "unspecified", name: "Unspecified", description: "A dread is declared, kind not recorded. It still counts." },
];

export function horrorKindById(id: string): HorrorVocabDef<HorrorKind> | null {
  return HORROR_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's declared filing state for the threat. Kept
 *  beside — never overwritten by — the state derived from beats;
 *  a record declared "resolved" with no resolution beat is
 *  reported as exactly that mismatch, for the writer to settle.
 *  "Deliberately unresolved" is a complete design, not an
 *  unfinished one. */
export const HORROR_STATUSES = [
  "planned", "seeded", "looming", "active", "confronted",
  "contained", "escaped", "resolved", "deliberately-unresolved",
  "deferred", "discarded", "unspecified",
] as const;
export type HorrorStatus = (typeof HORROR_STATUSES)[number];

export const HORROR_STATUS_DEFS: readonly HorrorVocabDef<HorrorStatus>[] = [
  { id: "planned", name: "Planned", description: "Declared before (or without yet) appearing in the draft." },
  { id: "seeded", name: "Seeded", description: "Unease or signs are on the page; the threat itself has not arrived." },
  { id: "looming", name: "Looming", description: "Known of, approaching, or gathering; contact still ahead or held off." },
  { id: "active", name: "Active", description: "In play: contact, pursuit, or harm is happening in the draft." },
  { id: "confronted", name: "Confronted", description: "The threat has been faced directly, whatever facing it settled." },
  { id: "contained", name: "Contained", description: "Held, bound, or kept somewhere — by declared rules, not necessarily ended." },
  { id: "escaped", name: "Escaped", description: "The threatened got away from it; whether it is finished is a separate filing." },
  { id: "resolved", name: "Resolved", description: "The writer considers the threat settled in the draft, in whatever way they file as settled." },
  { id: "deliberately-unresolved", name: "Deliberately unresolved", description: "The threat is left open by design in this document; the openness itself is the point." },
  { id: "deferred", name: "Deferred", description: "Deliberately pushed past this document or instalment." },
  { id: "discarded", name: "Discarded", description: "Deliberately set aside. The record stays readable; discarding is a decision, not a deletion." },
  { id: "unspecified", name: "Unspecified", description: "No declared state; the beats speak for themselves." },
];

export function horrorStatusById(id: string): HorrorVocabDef<HorrorStatus> | null {
  return HORROR_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** Where the dread sits in the document's structure. A whole
 *  document's haunting and one character's private dread can
 *  share a section without being the same record. */
export const HORROR_SCOPES = [
  "document", "storyline", "character", "family", "place",
  "world", "episode", "song", "unspecified",
] as const;
export type HorrorScope = (typeof HORROR_SCOPES)[number];

export const HORROR_SCOPE_DEFS: readonly HorrorVocabDef<HorrorScope>[] = [
  { id: "document", name: "Document", description: "A dread running through the whole piece." },
  { id: "storyline", name: "Storyline", description: "A threat inside one plotline; name it in the scope label." },
  { id: "character", name: "Character", description: "One character's dread, wherever in the document it follows them." },
  { id: "family", name: "Family", description: "A household's or line's shared dread, inherited by everyone in it." },
  { id: "place", name: "Place", description: "A location's dread, felt by whoever enters it." },
  { id: "world", name: "World", description: "The setting's own threat: what the rules of this world allow to hunt." },
  { id: "episode", name: "Episode", description: "The threat behind one episode, chapter-arc, or instalment." },
  { id: "song", name: "Song", description: "The dread a song keeps circling: what the chorus is afraid of." },
  { id: "unspecified", name: "Unspecified", description: "Scope not recorded; the dread still counts." },
];

export function horrorScopeById(id: string): HorrorVocabDef<HorrorScope> | null {
  return HORROR_SCOPE_DEFS.find((d) => d.id === id) ?? null;
}

/** The role a tagged beat plays in the dread, in canonical
 *  unease-to-echo order (the order beats sort by inside one
 *  section). A record need not use every role, or use them in
 *  this order across sections — order here is a sorting
 *  convention, not a template, and no role is a required step
 *  toward any other. */
export const HORROR_BEAT_ROLES = [
  "unease", "sign", "warning",
  "disbelief", "isolation",
  "sighting", "pursuit", "near-miss", "harm",
  "refuge", "learning", "escalation",
  "confrontation", "escape", "containment", "repelling",
  "aftermath", "echo",
  "unspecified",
] as const;
export type HorrorBeatRole = (typeof HORROR_BEAT_ROLES)[number];

export const HORROR_BEAT_ROLE_DEFS: readonly HorrorVocabDef<HorrorBeatRole>[] = [
  { id: "unease", name: "Unease", description: "Dread without a named cause on the page: a wrongness registered, a room gone quiet." },
  { id: "sign", name: "Sign", description: "A trace, omen, or mark the writer files as belonging to this threat, whether or not anyone reads it." },
  { id: "warning", name: "Warning", description: "Someone or something warns: a rule spoken, a story told, a door said to stay shut." },
  { id: "disbelief", name: "Disbelief", description: "The threat is doubted, explained away, or refused — by a character, a household, an authority." },
  { id: "isolation", name: "Isolation", description: "Help, company, or escape routes are cut off, as the writer files it." },
  { id: "sighting", name: "Sighting", description: "The threat is encountered or perceived directly, in whatever form the writer gives it." },
  { id: "pursuit", name: "Pursuit", description: "The threat closes distance, or the threatened run: chase, stalking, a presence keeping pace." },
  { id: "near-miss", name: "Near miss", description: "Contact almost happens, or harm almost lands; the almost is the beat." },
  { id: "harm", name: "Harm", description: "A cost is paid on the page — injury, loss, change — as the writer files it, at whatever scale." },
  { id: "refuge", name: "Refuge", description: "Safety, respite, or shelter is reached or made, for however long it holds." },
  { id: "learning", name: "Learning", description: "A rule, limit, or truth about the threat is learned — or believed learned — here." },
  { id: "escalation", name: "Escalation", description: "The threat grows closer, stronger, bolder, or harder to refuse, as filed." },
  { id: "confrontation", name: "Confrontation", description: "The threat is faced directly: fought, spoken to, entered, refused." },
  { id: "escape", name: "Escape", description: "The threatened get away from the threat, at whatever cost the getting charges." },
  { id: "containment", name: "Containment", description: "The threat is bound, sealed, kept, or held to its declared limits." },
  { id: "repelling", name: "Repelling", description: "The threat is driven off, banished, or turned back, for now or for good as filed." },
  { id: "aftermath", name: "Aftermath", description: "A beat that happens because of what the threat did or what facing it cost." },
  { id: "echo", name: "Echo", description: "The dread recurs later at lower volume: a sound, a place revisited, a habit that remains." },
  { id: "unspecified", name: "Unspecified", description: "Part of this dread, role not recorded." },
];

export function horrorBeatRoleById(id: string): HorrorVocabDef<HorrorBeatRole> | null {
  return HORROR_BEAT_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** Roles that seed dread before (or without) contact. */
export const HORROR_DREAD_ROLES: readonly HorrorBeatRole[] = [
  "unease", "sign", "warning",
];
/** Roles where the threat makes or nearly makes contact. */
export const HORROR_CONTACT_ROLES: readonly HorrorBeatRole[] = [
  "sighting", "pursuit", "near-miss", "harm",
];
/** Roles that tighten the situation around the threatened. */
export const HORROR_PRESSURE_ROLES: readonly HorrorBeatRole[] = [
  "disbelief", "isolation", "escalation",
];
/** Roles that record safety or respite. */
export const HORROR_RESPITE_ROLES: readonly HorrorBeatRole[] = ["refuge"];
/** Roles that move knowledge of the threat or its rules. */
export const HORROR_KNOWLEDGE_ROLES: readonly HorrorBeatRole[] = [
  "warning", "learning",
];
/** Roles that face, flee, bind, or turn back the threat. */
export const HORROR_RESOLUTION_ROLES: readonly HorrorBeatRole[] = [
  "confrontation", "escape", "containment", "repelling",
];
/** The direct facing, short of its outcome. */
export const HORROR_CONFRONTATION_ROLES: readonly HorrorBeatRole[] = [
  "confrontation",
];
/** Roles where the document lives with what happened. */
export const HORROR_AFTERMATH_ROLES: readonly HorrorBeatRole[] = [
  "aftermath", "echo",
];
/** Roles that work the dread without resolving it. */
export const HORROR_DEVELOPMENT_ROLES: readonly HorrorBeatRole[] = [
  ...HORROR_DREAD_ROLES, "disbelief", "isolation",
  ...HORROR_CONTACT_ROLES, ...HORROR_RESPITE_ROLES,
  "learning", "escalation",
];
/** Roles that tie the dread to a present beat by their nature. */
export const HORROR_PRESENT_LINK_ROLES: readonly HorrorBeatRole[] = [
  "confrontation", "harm",
];

/** How visible the material is at a beat, as the writer judges
 *  it — recorded separately from the role so a sighting can
 *  still be withheld from everyone and a sign can be misread in
 *  plain sight. */
export const HORROR_VISIBILITIES = [
  "shown", "hinted", "withheld", "misread", "ambiguous",
  "unspecified",
] as const;
export type HorrorVisibility = (typeof HORROR_VISIBILITIES)[number];

export const HORROR_VISIBILITY_DEFS: readonly HorrorVocabDef<HorrorVisibility>[] = [
  { id: "shown", name: "Shown", description: "The material itself is on the page here, available to whomever the audience names." },
  { id: "hinted", name: "Hinted", description: "Only the outline is given: that something is there, not what it is." },
  { id: "withheld", name: "Withheld", description: "The material is pointedly not given here, though the beat turns on it." },
  { id: "misread", name: "Misread", description: "Given, but read wrongly — by the cast, the reader, or both, as the writer files it." },
  { id: "ambiguous", name: "Ambiguous", description: "Given in a form that supports more than one reading, and filed as doing so." },
  { id: "unspecified", name: "Unspecified", description: "Visibility not recorded for this beat." },
];

export function horrorVisibilityById(id: string): HorrorVocabDef<HorrorVisibility> | null {
  return HORROR_VISIBILITY_DEFS.find((d) => d.id === id) ?? null;
}

/** Whom a beat's material reaches, as the writer judges it.
 *  The reader knowing what the cast does not (and the reverse)
 *  is a structure this axis exists to make visible. */
export const HORROR_AUDIENCES = [
  "reader", "cast", "reader-and-cast", "nobody", "unspecified",
] as const;
export type HorrorAudience = (typeof HORROR_AUDIENCES)[number];

export const HORROR_AUDIENCE_DEFS: readonly HorrorVocabDef<HorrorAudience>[] = [
  { id: "reader", name: "Reader", description: "The material reaches the reader; the cast in the scene does not get it." },
  { id: "cast", name: "Cast", description: "Characters get it here; the reader is kept outside the telling." },
  { id: "reader-and-cast", name: "Reader and cast", description: "Reader and characters receive the material together, in the same beat." },
  { id: "nobody", name: "Nobody", description: "The beat turns on the dread and gives its material to no one: pure withholding." },
  { id: "unspecified", name: "Unspecified", description: "Audience not recorded for this beat." },
];

export function horrorAudienceById(id: string): HorrorVocabDef<HorrorAudience> | null {
  return HORROR_AUDIENCE_DEFS.find((d) => d.id === id) ?? null;
}

/** How certain the material is filed as being at a beat, as the
 *  writer judges it. Certainty is recorded, never settled here:
 *  a denied threat may be real, a confirmed one may be a lie the
 *  draft later reprices, and ambiguous is a complete filing. */
export const HORROR_CERTAINTIES = [
  "confirmed", "rumoured", "doubted", "denied", "ambiguous",
  "unspecified",
] as const;
export type HorrorCertainty = (typeof HORROR_CERTAINTIES)[number];

export const HORROR_CERTAINTY_DEFS: readonly HorrorVocabDef<HorrorCertainty>[] = [
  { id: "confirmed", name: "Confirmed", description: "Filed as settled here: the threat, sign, or rule is taken as real by whomever the audience names." },
  { id: "rumoured", name: "Rumoured", description: "Carried as story, hearsay, or local knowledge, neither confirmed nor dismissed." },
  { id: "doubted", name: "Doubted", description: "Questioned on the page: someone is not sure, and the not-sure is recorded." },
  { id: "denied", name: "Denied", description: "Refused outright here — an explanation insisted on, a warning waved away." },
  { id: "ambiguous", name: "Ambiguous", description: "Filed as supporting more than one account of what is happening." },
  { id: "unspecified", name: "Unspecified", description: "Certainty not recorded for this beat." },
];

export function horrorCertaintyById(id: string): HorrorVocabDef<HorrorCertainty> | null {
  return HORROR_CERTAINTY_DEFS.find((d) => d.id === id) ?? null;
}

/** Writer-judged weight of a beat in the dread. */
export type HorrorWeight = 1 | 2 | 3;
export const HORROR_WEIGHTS: readonly HorrorWeight[] = [1, 2, 3];

export const HORROR_WEIGHT_DEFS: readonly {
  weight: HorrorWeight;
  name: string;
  description: string;
}[] = [
  { weight: 1, name: "Light", description: "A touch: a sign glimpsed, an echo of the dread." },
  { weight: 2, name: "Standard", description: "A working beat of dread, contact, or pressure." },
  { weight: 3, name: "Load-bearing", description: "The beat the dread stands or falls on — often the confrontation itself." },
];

export function clampHorrorWeight(raw: unknown): HorrorWeight | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const n = Math.trunc(raw);
  return n === 1 || n === 2 || n === 3 ? n : null;
}

export const MAX_HORRORS = 300;
export const MAX_HORROR_LINKS = 50;

/** Default absence (in whole sections) before a beat after a gap
 *  counts as a return rather than a continuation. */
export const DEFAULT_HORROR_RETURN_ABSENT_SECTIONS = 2;
/** Trailing sections after a still-looming/active record's last
 *  beat before it is described as dormant. A description
 *  threshold, not a deadline: a deliberately unresolved,
 *  contained, escaped, resolved, or deferred threat is exempt,
 *  since silence is its design. */
export const DEFAULT_HORROR_DORMANT_SECTIONS = 3;
/** Section distance at or under which two distinct records'
 *  first resolutions count as clustered — threats resolving in
 *  one stretch of document, by design or by pile-up. */
export const DEFAULT_HORROR_RESOLUTION_CLUSTER_SECTIONS = 1;

/* ------------------------------------------------------------------ */
/* Definitions (writer-declared dread/threat records)                  */
/* ------------------------------------------------------------------ */

export interface HorrorDefinition {
  id: string;
  /** Writer's name for the dread ("The thing in the walls",
   *  "Grandmother's rule"). Names are the writer's; the record
   *  assumes nothing from them. */
  name: string;
  kind: HorrorKind;
  /** Writer's declared filing state; see HORROR_STATUSES. */
  status: HorrorStatus;
  scope: HorrorScope;
  /** Which character/place/… the scope names; "" for the
   *  document as a whole or when unrecorded. */
  scopeLabel: string;
  /** What the writer declares the threat to be, in their words.
   *  Empty or unsettled is allowed — a named dread may be
   *  declared before its nature is decided, or never decided. */
  threatLabel: string;
  /** What is feared, in the writer's words — which may differ
   *  from what the threat is declared to be. */
  dreadLabel: string;
  /** The rules and limits the writer declares for the threat
   *  ("it cannot cross running water", "never answer it"). */
  rulesLabel: string;
  /** How the threat announces itself, as declared. */
  signsLabel: string;
  /** What the writer declares can hold, hurt, or turn it. */
  vulnerabilityLabel: string;
  /** Where or how safety is declared to exist, if anywhere. */
  refugeLabel: string;
  /** How the writer means any confrontation to arrive, in
   *  their words ("she goes back in alone", "never faced"). */
  intendedConfrontation: string;
  /** When it is meant to land, in the writer's words. */
  confrontationTimingLabel: string;
  /** Whom the confrontation (or its truth) is meant to reach;
   *  see HORROR_AUDIENCES. "nobody" is a complete intention. */
  intendedAudience: HorrorAudience;
  /** What rides on the dread: what facing, fleeing, or
   *  ignoring it costs. */
  stakes: string;
  /** What changes when the threat is faced or its rules are
   *  known — for the cast, the reader, or both, as declared. */
  whatChangesWhenFaced: string;
  /** Free notes: why this dread, what must not surface early. */
  notes: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Where the writer means the first resolution to sit, as a
   *  0..1 position across the document's sections; null when
   *  undeclared. The placed resolution's distance from this
   *  target is described, never scored. */
  targetResolutionPosition: number | null;
  /** Opaque ids of signs the writer declares for this threat.
   *  Beats tag which sign they touch; declared-but-unplaced
   *  and placed-but-undeclared are both reported. */
  declaredSignIds: string[];
  /** Opaque ids of rules/limits the writer declares. Beats tag
   *  which rules they touch, learn, or break. */
  declaredRuleIds: string[];
  /** Opaque ids of refuges the writer declares: places,
   *  methods, or people filed as safety. */
  declaredRefugeIds: string[];
  /** Opaque ids of costs the writer declares this threat can
   *  charge. Beats tag which costs are paid. */
  declaredCostIds: string[];
  /** Opaque ids of people the writer declares threatened. */
  threatenedIds: string[];
  /** Opaque ids of people who already know the threat or its
   *  rules when the document opens, as declared. */
  knowerIds: string[];
  /** Opaque ids of people who do not know, as declared. */
  unawareIds: string[];
  /** Opaque ids of people who doubt or deny the threat, as
   *  declared. A skeptic who is not a declared knower is
   *  reported: doubting what one has not been told is a
   *  structure worth seeing. */
  skepticIds: string[];
  /** Opaque ids of people declared as protecting others from
   *  this threat. A protector not declared among the knowers
   *  is reported likewise. */
  protectorIds: string[];
  /** Opaque ids of present-tense beats this dread is declared
   *  to feed. Beats may also link present beats section by
   *  section; the union is reported, sources kept apart. */
  linkedPresentBeatIds: string[];
  /** Opaque links to codex entities / character records the
   *  dread concerns, beyond the threatened and knowers. */
  linkedCharacterIds: string[];
  /** Opaque links to conflictDepth oppositions this drives. */
  linkedConflictIds: string[];
  /** Opaque links to mysteryDepth questions this threat holds. */
  linkedMysteryIds: string[];
  /** Opaque links to revealDepth secrets its rules carry. */
  linkedRevealIds: string[];
  /** Opaque links to climaxDepth peaks a confrontation lands on. */
  linkedClimaxIds: string[];
  /** Opaque links to arcDepth character arcs this dread tests. */
  linkedArcIds: string[];
  /** Opaque links to foreshadowDepth promises these signs pay. */
  linkedForeshadowIds: string[];
  /** Opaque links to settingDepth places this dread belongs to. */
  linkedSettingIds: string[];
  /** Opaque links to endingDepth candidates this dread feeds. */
  linkedEndingIds: string[];
  /** Retired records stay readable and keep their beats;
   *  archiving is a filing decision, not a deletion. */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Fields the declared-shape checklist inspects. A checklist, not
 *  a grade — a planned dread may legitimately declare almost
 *  nothing beyond its name. */
export const HORROR_DECLARED_FIELDS = [
  "kind", "status", "scope", "threatLabel", "dreadLabel",
  "rulesLabel", "signsLabel", "vulnerabilityLabel", "refugeLabel",
  "intendedConfrontation", "confrontationTimingLabel",
  "intendedAudience", "stakes", "whatChangesWhenFaced",
  "targetResolutionPosition", "notes", "signs", "rules",
  "refuges", "costs", "threatened", "knowers", "unaware",
  "skeptics", "protectors", "presentBeatLinks", "links",
] as const;
export type HorrorDeclaredField = (typeof HORROR_DECLARED_FIELDS)[number];

export const horrorNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

const cleanTargetPosition = (raw: unknown): number | null =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= 0 && raw <= 1
    ? round2(raw) : null;

export function sanitizeHorrorDefinition(raw: unknown): HorrorDefinition | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 200);
  if (!id || !name) return null;
  return {
    id,
    name,
    kind: pickVocab(raw.kind, HORROR_KINDS, "unspecified"),
    status: pickVocab(raw.status, HORROR_STATUSES, "unspecified"),
    scope: pickVocab(raw.scope, HORROR_SCOPES, "unspecified"),
    scopeLabel: cleanText(raw.scopeLabel, 200),
    threatLabel: cleanText(raw.threatLabel, 1000),
    dreadLabel: cleanText(raw.dreadLabel, 1000),
    rulesLabel: cleanText(raw.rulesLabel, 1000),
    signsLabel: cleanText(raw.signsLabel, 1000),
    vulnerabilityLabel: cleanText(raw.vulnerabilityLabel, 1000),
    refugeLabel: cleanText(raw.refugeLabel, 1000),
    intendedConfrontation: cleanText(raw.intendedConfrontation, 1000),
    confrontationTimingLabel: cleanText(raw.confrontationTimingLabel, 200),
    intendedAudience: pickVocab(raw.intendedAudience, HORROR_AUDIENCES, "unspecified"),
    stakes: cleanText(raw.stakes, 1000),
    whatChangesWhenFaced: cleanText(raw.whatChangesWhenFaced, 1000),
    notes: cleanText(raw.notes, 2000),
    colorToken: cleanText(raw.colorToken, 64),
    targetResolutionPosition: cleanTargetPosition(raw.targetResolutionPosition),
    declaredSignIds: cleanIdList(raw.declaredSignIds, MAX_HORROR_LINKS),
    declaredRuleIds: cleanIdList(raw.declaredRuleIds, MAX_HORROR_LINKS),
    declaredRefugeIds: cleanIdList(raw.declaredRefugeIds, MAX_HORROR_LINKS),
    declaredCostIds: cleanIdList(raw.declaredCostIds, MAX_HORROR_LINKS),
    threatenedIds: cleanIdList(raw.threatenedIds, MAX_HORROR_LINKS),
    knowerIds: cleanIdList(raw.knowerIds, MAX_HORROR_LINKS),
    unawareIds: cleanIdList(raw.unawareIds, MAX_HORROR_LINKS),
    skepticIds: cleanIdList(raw.skepticIds, MAX_HORROR_LINKS),
    protectorIds: cleanIdList(raw.protectorIds, MAX_HORROR_LINKS),
    linkedPresentBeatIds: cleanIdList(raw.linkedPresentBeatIds, MAX_HORROR_LINKS),
    linkedCharacterIds: cleanIdList(raw.linkedCharacterIds, MAX_HORROR_LINKS),
    linkedConflictIds: cleanIdList(raw.linkedConflictIds, MAX_HORROR_LINKS),
    linkedMysteryIds: cleanIdList(raw.linkedMysteryIds, MAX_HORROR_LINKS),
    linkedRevealIds: cleanIdList(raw.linkedRevealIds, MAX_HORROR_LINKS),
    linkedClimaxIds: cleanIdList(raw.linkedClimaxIds, MAX_HORROR_LINKS),
    linkedArcIds: cleanIdList(raw.linkedArcIds, MAX_HORROR_LINKS),
    linkedForeshadowIds: cleanIdList(raw.linkedForeshadowIds, MAX_HORROR_LINKS),
    linkedSettingIds: cleanIdList(raw.linkedSettingIds, MAX_HORROR_LINKS),
    linkedEndingIds: cleanIdList(raw.linkedEndingIds, MAX_HORROR_LINKS),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; junk dropped, later duplicate id wins (and
 *  takes the later position), capped at MAX_HORRORS. */
export function sanitizeHorrorDefinitions(raw: unknown): HorrorDefinition[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, HorrorDefinition>();
  for (const item of raw) {
    const definition = sanitizeHorrorDefinition(item);
    if (!definition) continue;
    byId.delete(definition.id);
    byId.set(definition.id, definition);
  }
  return [...byId.values()].slice(0, MAX_HORRORS);
}

export interface HorrorUpsertResult {
  ok: boolean;
  definitions: HorrorDefinition[];
}

/** Pure upsert: replaces any definition with the same id (moving
 *  it to the end), appends otherwise. Invalid input is a no-op
 *  with ok=false; the input list is never mutated. */
export function upsertHorrorDefinition(
  definitions: readonly HorrorDefinition[],
  raw: unknown,
): HorrorUpsertResult {
  const definition = sanitizeHorrorDefinition(raw);
  if (!definition) return { ok: false, definitions: [...definitions] };
  const rest = definitions.filter((d) => d.id !== definition.id);
  return { ok: true, definitions: [...rest, definition].slice(-MAX_HORRORS) };
}

export function removeHorrorDefinition(
  definitions: readonly HorrorDefinition[],
  id: string,
): HorrorDefinition[] {
  return definitions.filter((d) => d.id !== id);
}

export function horrorDefinitionById(
  definitions: readonly HorrorDefinition[],
  id: string,
): HorrorDefinition | null {
  return definitions.find((d) => d.id === id) ?? null;
}

/** Set a definition's declared status. A dread is not exclusive
 *  — many threats can loom at once — so no other definition is
 *  touched. Unknown id / invalid status: ok=false, unchanged. */
export function setHorrorStatus(
  definitions: readonly HorrorDefinition[],
  id: string,
  status: HorrorStatus,
): HorrorUpsertResult {
  if (!(HORROR_STATUSES as readonly string[]).includes(status) ||
      !horrorDefinitionById(definitions, id)) {
    return { ok: false, definitions: [...definitions] };
  }
  return {
    ok: true,
    definitions: definitions.map((d) => (d.id === id ? { ...d, status } : d)),
  };
}

/** Which declared fields carry content. `links` counts any
 *  linked-* record list being present; signs, rules, refuges,
 *  costs, and who knows are their own fields, since the
 *  apparatus and the knowledge are the core of the record. */
export function horrorDeclaredFields(
  definition: HorrorDefinition,
): { declared: HorrorDeclaredField[]; missing: HorrorDeclaredField[] } {
  const present: Record<HorrorDeclaredField, boolean> = {
    kind: definition.kind !== "unspecified",
    status: definition.status !== "unspecified",
    scope: definition.scope !== "unspecified",
    threatLabel: definition.threatLabel.length > 0,
    dreadLabel: definition.dreadLabel.length > 0,
    rulesLabel: definition.rulesLabel.length > 0,
    signsLabel: definition.signsLabel.length > 0,
    vulnerabilityLabel: definition.vulnerabilityLabel.length > 0,
    refugeLabel: definition.refugeLabel.length > 0,
    intendedConfrontation: definition.intendedConfrontation.length > 0,
    confrontationTimingLabel: definition.confrontationTimingLabel.length > 0,
    intendedAudience: definition.intendedAudience !== "unspecified",
    stakes: definition.stakes.length > 0,
    whatChangesWhenFaced: definition.whatChangesWhenFaced.length > 0,
    targetResolutionPosition: definition.targetResolutionPosition !== null,
    notes: definition.notes.length > 0,
    signs: definition.declaredSignIds.length > 0,
    rules: definition.declaredRuleIds.length > 0,
    refuges: definition.declaredRefugeIds.length > 0,
    costs: definition.declaredCostIds.length > 0,
    threatened: definition.threatenedIds.length > 0,
    knowers: definition.knowerIds.length > 0,
    unaware: definition.unawareIds.length > 0,
    skeptics: definition.skepticIds.length > 0,
    protectors: definition.protectorIds.length > 0,
    presentBeatLinks: definition.linkedPresentBeatIds.length > 0,
    links: definition.linkedCharacterIds.length +
      definition.linkedConflictIds.length +
      definition.linkedMysteryIds.length +
      definition.linkedRevealIds.length +
      definition.linkedClimaxIds.length +
      definition.linkedArcIds.length +
      definition.linkedForeshadowIds.length +
      definition.linkedSettingIds.length +
      definition.linkedEndingIds.length > 0,
  };
  const declared: HorrorDeclaredField[] = [];
  const missing: HorrorDeclaredField[] = [];
  for (const field of HORROR_DECLARED_FIELDS) {
    (present[field] ? declared : missing).push(field);
  }
  return { declared, missing };
}

/** Case-insensitive substring search over name, scope label,
 *  threat, dread, rules, and stakes. Empty query returns every
 *  definition. */
export function searchHorrorDefinitions(
  definitions: readonly HorrorDefinition[],
  query: string,
): HorrorDefinition[] {
  const needle = horrorNameKey(query);
  if (!needle) return [...definitions];
  return definitions.filter((d) =>
    [d.name, d.scopeLabel, d.threatLabel, d.dreadLabel, d.rulesLabel, d.stakes]
      .some((field) => field.toLowerCase().includes(needle)));
}

/* ------------------------------------------------------------------ */
/* Sections (caller-ordered draft order)                               */
/* ------------------------------------------------------------------ */

export interface HorrorSectionRef {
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

export function sanitizeHorrorSection(raw: unknown): HorrorSectionRef | null {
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

export interface SanitizedHorrorSections {
  sections: HorrorSectionRef[];
  /** Ids seen more than once; the first occurrence wins, since
   *  section order is positional and a later duplicate would move
   *  every beat after it. */
  duplicateIds: string[];
  /** Entries dropped as unusable. */
  dropped: number;
}

export function sanitizeHorrorSections(raw: unknown): SanitizedHorrorSections {
  if (!Array.isArray(raw)) return { sections: [], duplicateIds: [], dropped: 0 };
  const seen = new Set<string>();
  const sections: HorrorSectionRef[] = [];
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeHorrorSection(item);
    if (!section) {
      dropped += 1;
      continue;
    }
    if (seen.has(section.id)) {
      if (!duplicateIds.includes(section.id)) duplicateIds.push(section.id);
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
export function horrorSectionsFromSections(
  raw: readonly unknown[],
): HorrorSectionRef[] {
  return sanitizeHorrorSections(raw).sections;
}

/* ------------------------------------------------------------------ */
/* Beats (writer-tagged dread in a section)                            */
/* ------------------------------------------------------------------ */

export interface HorrorBeat {
  horrorId: string;
  sectionId: string;
  role: HorrorBeatRole;
  /** How visible the material is here, writer-judged. */
  visibility: HorrorVisibility;
  /** Whom this beat's material reaches, writer-judged. */
  audience: HorrorAudience;
  /** How certain the material is filed as being, writer-judged. */
  certainty: HorrorCertainty;
  weight: HorrorWeight;
  /** Opaque ids of declared (or undeclared) signs this beat touches. */
  signIds: string[];
  /** Opaque ids of rules this beat touches. */
  ruleIds: string[];
  /** Opaque ids of refuges this beat touches. */
  refugeIds: string[];
  /** Opaque ids of costs this beat touches. */
  costIds: string[];
  /** Opaque ids of rules learned at this beat, whatever its
   *  role — a warning can teach a rule without being filed as
   *  learning. Learned is the writer's word; it does not mean
   *  the rule is true. */
  learnedRuleIds: string[];
  /** Opaque ids of rules broken at this beat, whatever its role. */
  brokenRuleIds: string[];
  /** Opaque ids of costs paid at this beat, whatever its role. */
  paidCostIds: string[];
  /** Opaque ids of people present at this beat. Empty when
   *  nobody on the page is tagged — a sign left for no one yet
   *  is a structure, not a gap. */
  presentIds: string[];
  /** Opaque ids of people threatened at this beat, whether or
   *  not they are present in the section. */
  threatenedIds: string[];
  /** Opaque ids of people who learn of the threat or its rules
   *  (or this piece of it) at this beat, as the writer tags them. */
  learnerIds: string[];
  /** Opaque ids of people still unaware after this beat, as
   *  the writer tags them. */
  stillUnawareIds: string[];
  /** Opaque ids of signs still open (unexplained, unanswered)
   *  in this section, as the writer tags them. On a resolution
   *  beat these are the signs open AT the resolution; on
   *  aftermath beats, the ones carried past it. */
  openSignIds: string[];
  /** Opaque ids of present-tense beats this beat touches. */
  presentBeatIds: string[];
  /** Writer's note on what this beat holds. */
  note: string;
  /** Optional snippet the writer pasted as evidence of the beat.
   *  Stored as given (whitespace-collapsed); never scanned. */
  evidence: string;
  updatedAt: number;
}

export function sanitizeHorrorBeat(raw: unknown): HorrorBeat | null {
  if (!isRecord(raw)) return null;
  const horrorId = cleanId(raw.horrorId);
  const sectionId = cleanId(raw.sectionId);
  if (!horrorId || !sectionId) return null;
  return {
    horrorId,
    sectionId,
    role: pickVocab(raw.role, HORROR_BEAT_ROLES, "unspecified"),
    visibility: pickVocab(raw.visibility, HORROR_VISIBILITIES, "unspecified"),
    audience: pickVocab(raw.audience, HORROR_AUDIENCES, "unspecified"),
    certainty: pickVocab(raw.certainty, HORROR_CERTAINTIES, "unspecified"),
    weight: clampHorrorWeight(raw.weight) ?? 2,
    signIds: cleanIdList(raw.signIds, MAX_HORROR_LINKS),
    ruleIds: cleanIdList(raw.ruleIds, MAX_HORROR_LINKS),
    refugeIds: cleanIdList(raw.refugeIds, MAX_HORROR_LINKS),
    costIds: cleanIdList(raw.costIds, MAX_HORROR_LINKS),
    learnedRuleIds: cleanIdList(raw.learnedRuleIds, MAX_HORROR_LINKS),
    brokenRuleIds: cleanIdList(raw.brokenRuleIds, MAX_HORROR_LINKS),
    paidCostIds: cleanIdList(raw.paidCostIds, MAX_HORROR_LINKS),
    presentIds: cleanIdList(raw.presentIds, MAX_HORROR_LINKS),
    threatenedIds: cleanIdList(raw.threatenedIds, MAX_HORROR_LINKS),
    learnerIds: cleanIdList(raw.learnerIds, MAX_HORROR_LINKS),
    stillUnawareIds: cleanIdList(raw.stillUnawareIds, MAX_HORROR_LINKS),
    openSignIds: cleanIdList(raw.openSignIds, MAX_HORROR_LINKS),
    presentBeatIds: cleanIdList(raw.presentBeatIds, MAX_HORROR_LINKS),
    note: cleanText(raw.note, 1000),
    evidence: cleanText(raw.evidence, 1000),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const horrorBeatKey = (
  horrorId: string, sectionId: string, role: HorrorBeatRole,
): string => `${horrorId}\n${sectionId}\n${role}`;

/** Sanitize a list; junk dropped, later duplicate key wins. */
export function sanitizeHorrorBeats(raw: unknown): HorrorBeat[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, HorrorBeat>();
  for (const item of raw) {
    const beat = sanitizeHorrorBeat(item);
    if (!beat) continue;
    const key = horrorBeatKey(beat.horrorId, beat.sectionId, beat.role);
    byKey.delete(key);
    byKey.set(key, beat);
  }
  return [...byKey.values()];
}

export interface HorrorBeatUpsertResult {
  ok: boolean;
  beats: HorrorBeat[];
}

export function upsertHorrorBeat(
  beats: readonly HorrorBeat[],
  raw: unknown,
): HorrorBeatUpsertResult {
  const beat = sanitizeHorrorBeat(raw);
  if (!beat) return { ok: false, beats: [...beats] };
  const key = horrorBeatKey(beat.horrorId, beat.sectionId, beat.role);
  const rest = beats.filter(
    (b) => horrorBeatKey(b.horrorId, b.sectionId, b.role) !== key);
  return { ok: true, beats: [...rest, beat] };
}

export function removeHorrorBeat(
  beats: readonly HorrorBeat[],
  horrorId: string,
  sectionId: string,
  role: HorrorBeatRole,
): HorrorBeat[] {
  const key = horrorBeatKey(horrorId, sectionId, role);
  return beats.filter(
    (b) => horrorBeatKey(b.horrorId, b.sectionId, b.role) !== key);
}

export function horrorBeatFor(
  beats: readonly HorrorBeat[],
  horrorId: string,
  sectionId: string,
  role: HorrorBeatRole,
): HorrorBeat | null {
  return beats.find((b) => b.horrorId === horrorId &&
    b.sectionId === sectionId && b.role === role) ?? null;
}

export function horrorBeatsForHorror(
  beats: readonly HorrorBeat[],
  horrorId: string,
): HorrorBeat[] {
  return beats.filter((b) => b.horrorId === horrorId);
}

export function horrorBeatsForSection(
  beats: readonly HorrorBeat[],
  sectionId: string,
): HorrorBeat[] {
  return beats.filter((b) => b.sectionId === sectionId);
}

export interface PrunedHorrorBeats {
  beats: HorrorBeat[];
  /** Beats dropped because their record or section is unknown. */
  dropped: HorrorBeat[];
}

/** Drop beats pointing at unknown records/sections, reporting
 *  what was dropped rather than silently losing it. */
export function pruneHorrorBeats(
  beats: readonly HorrorBeat[],
  definitions: readonly HorrorDefinition[],
  sections: readonly HorrorSectionRef[],
): PrunedHorrorBeats {
  const horrorIds = new Set(definitions.map((d) => d.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const kept: HorrorBeat[] = [];
  const dropped: HorrorBeat[] = [];
  for (const beat of beats) {
    if (horrorIds.has(beat.horrorId) && sectionIds.has(beat.sectionId)) {
      kept.push(beat);
    } else {
      dropped.push(beat);
    }
  }
  return { beats: kept, dropped };
}

/* ------------------------------------------------------------------ */
/* Derived state, resolution shape, balance, spacing, visibility       */
/* ------------------------------------------------------------------ */

/** State derived from beats alone, by which role groups are
 *  present. The writer's declared status is reported beside it,
 *  never overwritten. "Resolved" records that a resolution beat
 *  exists — not that the threat ended, or that ending it was
 *  the aim. */
export type HorrorDerivedState =
  | "unplaced"
  | "dread-only"
  | "contact-without-resolution"
  | "pressure-without-contact"
  | "active"
  | "resolved"
  | "resolved-with-aftermath"
  | "echo-only";

export const HORROR_DERIVED_STATES: readonly HorrorDerivedState[] = [
  "unplaced", "dread-only", "contact-without-resolution",
  "pressure-without-contact", "active", "resolved",
  "resolved-with-aftermath", "echo-only",
];

export const HORROR_DERIVED_STATE_DEFS:
  readonly HorrorVocabDef<HorrorDerivedState>[] = [
  { id: "unplaced", name: "Unplaced", description: "Declared, with no beats in the draft yet." },
  { id: "dread-only", name: "Dread only", description: "Unease, signs, warnings, refuge, or learning on the page, with no contact, pressure, or resolution tagged; dread can be the whole design." },
  { id: "contact-without-resolution", name: "Contact without resolution", description: "The threat has been sighted, pursued, or has harmed, with no pressure build and no resolution tagged." },
  { id: "pressure-without-contact", name: "Pressure without contact", description: "Disbelief, isolation, or escalation tightening around the threatened, with no contact tagged yet." },
  { id: "active", name: "Active", description: "Contact alongside pressure, and no resolution tagged yet." },
  { id: "resolved", name: "Resolved", description: "A confrontation, escape, containment, or repelling beat exists, with no beat after the first resolution." },
  { id: "resolved-with-aftermath", name: "Resolved with aftermath", description: "A resolution is tagged and the document lives past it in this record's own beats." },
  { id: "echo-only", name: "Echo only", description: "Only aftermath, echo, or unspecified beats: the dread is present as consequence or atmosphere, its substance elsewhere or earlier." },
];

export function horrorDerivedStateById(
  id: string,
): HorrorVocabDef<HorrorDerivedState> | null {
  return HORROR_DERIVED_STATE_DEFS.find((d) => d.id === id) ?? null;
}

export function deriveHorrorState(roles: {
  hasDread: boolean;
  hasContact: boolean;
  hasPressure: boolean;
  hasRespite: boolean;
  hasKnowledge: boolean;
  hasResolution: boolean;
  /** Any beat in a section after the first resolution's section. */
  hasBeatAfterResolution: boolean;
  beatCount: number;
}): HorrorDerivedState {
  if (roles.beatCount === 0) return "unplaced";
  if (roles.hasResolution) {
    return roles.hasBeatAfterResolution
      ? "resolved-with-aftermath" : "resolved";
  }
  if (roles.hasContact && roles.hasPressure) return "active";
  if (roles.hasContact) return "contact-without-resolution";
  if (roles.hasPressure) return "pressure-without-contact";
  if (roles.hasDread || roles.hasRespite || roles.hasKnowledge) {
    return "dread-only";
  }
  return "echo-only";
}

/** Where the first resolution sits, by document third. A
 *  resolution in the opening third and one in the final section
 *  are different shapes; neither is the correct one. */
export type HorrorResolutionShape =
  | "no-resolution" | "unplaced" | "opening" | "middle" | "closing"
  | "terminal";

export const HORROR_RESOLUTION_SHAPES: readonly HorrorResolutionShape[] = [
  "no-resolution", "unplaced", "opening", "middle", "closing", "terminal",
];

export const HORROR_RESOLUTION_SHAPE_DEFS:
  readonly HorrorVocabDef<HorrorResolutionShape>[] = [
  { id: "no-resolution", name: "No resolution", description: "Beats exist and none is filed as confrontation, escape, containment, or repelling; the threat is left standing on the page." },
  { id: "unplaced", name: "Unplaced", description: "No beats, so no resolution placement to describe." },
  { id: "opening", name: "Opening", description: "The first resolution falls in the opening third; the document lives with it for most of its length." },
  { id: "middle", name: "Middle", description: "The first resolution falls in the middle third." },
  { id: "closing", name: "Closing", description: "The first resolution falls in the closing third, before the final section." },
  { id: "terminal", name: "Terminal", description: "The first resolution falls in the final section; facing the threat is the document's last word on it." },
];

export function horrorResolutionShapeById(
  id: string,
): HorrorVocabDef<HorrorResolutionShape> | null {
  return HORROR_RESOLUTION_SHAPE_DEFS.find((d) => d.id === id) ?? null;
}

export type HorrorSegmentId = "opening" | "middle" | "closing";
export const HORROR_SEGMENTS: readonly HorrorSegmentId[] = [
  "opening", "middle", "closing",
];

/** Segment of a section index, splitting sections into thirds
 *  by count. */
export const horrorSegmentOf = (
  index: number, sectionCount: number,
): HorrorSegmentId => {
  if (sectionCount <= 0) return "opening";
  const third = Math.floor((index * 3) / sectionCount);
  return HORROR_SEGMENTS[Math.min(2, Math.max(0, third))] as HorrorSegmentId;
};

export interface HorrorResolutionShapeInput {
  sectionCount: number;
  beatCount: number;
  resolutionIndex: number | null;
}

export function classifyHorrorResolutionShape(
  input: HorrorResolutionShapeInput,
): HorrorResolutionShape {
  if (input.beatCount === 0) return "unplaced";
  if (input.resolutionIndex === null) return "no-resolution";
  if (input.sectionCount > 0 &&
      input.resolutionIndex === input.sectionCount - 1) {
    return "terminal";
  }
  return horrorSegmentOf(input.resolutionIndex, input.sectionCount);
}

/** Which side of the dread carries the most beats, as tagged.
 *  A balance description, never a verdict: a dread-led record
 *  and a contact-led one are different instruments, and refuge
 *  can be the subject rather than the relief between scares. */
export type HorrorBalance =
  | "unplaced" | "dread-only" | "dread-led" | "contact-led"
  | "pressure-led" | "respite-led" | "evenly-mixed";

export const HORROR_BALANCES: readonly HorrorBalance[] = [
  "unplaced", "dread-only", "dread-led", "contact-led",
  "pressure-led", "respite-led", "evenly-mixed",
];

export const HORROR_BALANCE_DEFS: readonly HorrorVocabDef<HorrorBalance>[] = [
  { id: "unplaced", name: "Unplaced", description: "No beats, so no balance to describe." },
  { id: "dread-only", name: "Dread only", description: "Unease, signs, warnings, learning, resolutions, or echoes, with no contact, pressure, or respite tagged beyond the dread itself." },
  { id: "dread-led", name: "Dread-led", description: "Dread beats outnumber contact, pressure, and respite beats together, as tagged." },
  { id: "contact-led", name: "Contact-led", description: "Contact beats outnumber dread, pressure, and respite beats together, as tagged." },
  { id: "pressure-led", name: "Pressure-led", description: "Pressure beats outnumber dread, contact, and respite beats together, as tagged." },
  { id: "respite-led", name: "Respite-led", description: "Refuge beats outnumber dread, contact, and pressure beats together, as tagged." },
  { id: "evenly-mixed", name: "Evenly mixed", description: "No side outnumbers the others together; the dread is worked from several directions." },
];

export function horrorBalanceById(id: string): HorrorVocabDef<HorrorBalance> | null {
  return HORROR_BALANCE_DEFS.find((d) => d.id === id) ?? null;
}

export interface HorrorBalanceInput {
  beatCount: number;
  dreadCount: number;
  contactCount: number;
  pressureCount: number;
  respiteCount: number;
}

export function classifyHorrorBalance(input: HorrorBalanceInput): HorrorBalance {
  if (input.beatCount === 0) return "unplaced";
  const { dreadCount: d, contactCount: c, pressureCount: p, respiteCount: r } = input;
  if (c + p + r === 0) return "dread-only";
  if (d > c + p + r) return "dread-led";
  if (c > d + p + r) return "contact-led";
  if (p > d + c + r) return "pressure-led";
  if (r > d + c + p) return "respite-led";
  return "evenly-mixed";
}

/** How a record's marked sections are spaced across the
 *  document. Thresholds over the mean distance between marked
 *  sections: at or under 1.5 sections apart is clustered, at or
 *  over 4 is sparse. Spacing is a rhythm description — clustered
 *  dread and sparse dread keep different time, neither wrong. */
export type HorrorSpacingClass =
  | "unplaced" | "single-beat" | "clustered" | "even" | "sparse";

export const HORROR_SPACING_CLASSES: readonly HorrorSpacingClass[] = [
  "unplaced", "single-beat", "clustered", "even", "sparse",
];

export const HORROR_SPACING_CLASS_DEFS:
  readonly HorrorVocabDef<HorrorSpacingClass>[] = [
  { id: "unplaced", name: "Unplaced", description: "No marked sections, so no spacing to describe." },
  { id: "single-beat", name: "Single beat", description: "One marked section; the dread appears once, which can be the whole design." },
  { id: "clustered", name: "Clustered", description: "Marked sections sit close together on average (mean distance at or under 1.5 sections)." },
  { id: "even", name: "Even", description: "Marked sections recur at a middle distance on average (mean distance between 1.5 and 4 sections)." },
  { id: "sparse", name: "Sparse", description: "Marked sections sit far apart on average (mean distance at or over 4 sections); long silences between appearances." },
];

export function horrorSpacingClassById(
  id: string,
): HorrorVocabDef<HorrorSpacingClass> | null {
  return HORROR_SPACING_CLASS_DEFS.find((d) => d.id === id) ?? null;
}

export interface HorrorSpacingInput {
  /** Distinct marked section indices, ascending. */
  markedIndices: readonly number[];
}

export function classifyHorrorSpacing(
  input: HorrorSpacingInput,
): HorrorSpacingClass {
  const marked = [...new Set(input.markedIndices)].sort((a, b) => a - b);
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

export type HorrorVisibilityClass =
  | "unplaced" | "shown-led" | "hinted-led" | "withheld-led"
  | "mixed-visibility";

export const HORROR_VISIBILITY_CLASSES: readonly HorrorVisibilityClass[] = [
  "unplaced", "shown-led", "hinted-led", "withheld-led",
  "mixed-visibility",
];

export const HORROR_VISIBILITY_CLASS_DEFS:
  readonly HorrorVocabDef<HorrorVisibilityClass>[] = [
  { id: "unplaced", name: "Unplaced", description: "No beats, so no visibility balance to describe." },
  { id: "shown-led", name: "Shown-led", description: "Shown beats outnumber hinted-like and withheld-like beats together." },
  { id: "hinted-led", name: "Hinted-led", description: "Hinted or ambiguous beats outnumber shown and withheld-like beats together." },
  { id: "withheld-led", name: "Withheld-led", description: "Withheld or misread beats outnumber shown and hinted-like beats together." },
  { id: "mixed-visibility", name: "Mixed visibility", description: "No visibility side leads; the threat is given and held in comparable measure." },
];

export function horrorVisibilityClassById(
  id: string,
): HorrorVocabDef<HorrorVisibilityClass> | null {
  return HORROR_VISIBILITY_CLASS_DEFS.find((d) => d.id === id) ?? null;
}

export interface HorrorVisibilityClassInput {
  beatCount: number;
  shownCount: number;
  /** Hinted + ambiguous beats. */
  hintedCount: number;
  /** Withheld + misread beats. */
  withheldCount: number;
}

export function classifyHorrorVisibility(
  input: HorrorVisibilityClassInput,
): HorrorVisibilityClass {
  if (input.beatCount === 0) return "unplaced";
  const { shownCount: s, hintedCount: h, withheldCount: w } = input;
  if (s + h + w === 0) return "mixed-visibility";
  if (s > h + w) return "shown-led";
  if (h > s + w) return "hinted-led";
  if (w > s + h) return "withheld-led";
  return "mixed-visibility";
}

/** How the document lives past the first resolution, in this
 *  record's own beats. Thresholds over the tail after the
 *  resolution: no later beat is unabsorbed, a tail of one
 *  section is immediate, a tail over two sections covering at
 *  least half the marked span is a long tail. A terminal
 *  resolution is unabsorbed by construction — the confrontation
 *  as the last word is a shape, not a shortfall. */
export type HorrorAftermath =
  | "no-resolution" | "unplaced" | "unabsorbed" | "immediate"
  | "gradual" | "long-tail";

export const HORROR_AFTERMATHS: readonly HorrorAftermath[] = [
  "no-resolution", "unplaced", "unabsorbed", "immediate",
  "gradual", "long-tail",
];

export const HORROR_AFTERMATH_DEFS: readonly HorrorVocabDef<HorrorAftermath>[] = [
  { id: "no-resolution", name: "No resolution", description: "No resolution beat, so no aftermath to describe." },
  { id: "unplaced", name: "Unplaced", description: "No beats at all." },
  { id: "unabsorbed", name: "Unabsorbed", description: "A resolution with no beat of this record after it; the threat is faced and the document moves on." },
  { id: "immediate", name: "Immediate", description: "The record's beats run one section past the resolution and then stop." },
  { id: "gradual", name: "Gradual", description: "Beats continue past the resolution without dominating the record's span." },
  { id: "long-tail", name: "Long tail", description: "Most of the record's marked span sits after the resolution: living with what happened is the subject." },
];

export function horrorAftermathById(id: string): HorrorVocabDef<HorrorAftermath> | null {
  return HORROR_AFTERMATH_DEFS.find((d) => d.id === id) ?? null;
}

export interface HorrorAftermathInput {
  beatCount: number;
  resolutionIndex: number | null;
  lastBeatIndex: number | null;
  firstBeatIndex: number | null;
}

export function classifyHorrorAftermath(
  input: HorrorAftermathInput,
): HorrorAftermath {
  if (input.beatCount === 0) return "unplaced";
  if (input.resolutionIndex === null || input.lastBeatIndex === null) {
    return "no-resolution";
  }
  const tail = input.lastBeatIndex - input.resolutionIndex;
  if (tail <= 0) return "unabsorbed";
  if (tail === 1) return "immediate";
  const span = input.firstBeatIndex === null
    ? tail : input.lastBeatIndex - input.firstBeatIndex;
  if (tail > 2 && span > 0 && tail / span >= 0.5) return "long-tail";
  return "gradual";
}

export interface HorrorMixEntry<T extends string> {
  id: T;
  count: number;
  share: number;
}

const mixOf = <T extends string>(
  values: readonly T[], vocab: readonly T[],
): HorrorMixEntry<T>[] => {
  const counts = new Map<T, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return vocab
    .filter((id) => (counts.get(id) ?? 0) > 0)
    .map((id) => ({
      id,
      count: counts.get(id) as number,
      share: share(counts.get(id) as number, values.length),
    }))
    .sort((a, b) => b.count - a.count || vocab.indexOf(a.id) - vocab.indexOf(b.id));
};

/** Canonical beat order: section order, then role order
 *  (unease before sign before … before echo). */
const ROLE_RANK = new Map<HorrorBeatRole, number>(
  HORROR_BEAT_ROLES.map((role, i) => [role, i]));

export interface HorrorPlacedBeat extends HorrorBeat {
  sectionIndex: number;
  segment: HorrorSegmentId;
}

export interface HorrorReturn {
  /** Index of the marked section the dread returns in. */
  sectionIndex: number;
  sectionId: string;
  /** Whole unmarked sections immediately before the return. */
  absentSections: number;
}

export interface HorrorRun {
  startIndex: number;
  endIndex: number;
  length: number;
}

export interface HorrorSegmentProfile {
  segment: HorrorSegmentId;
  beatCount: number;
  dreadCount: number;
  contactCount: number;
  pressureCount: number;
  respiteCount: number;
  resolutionCount: number;
  aftermathCount: number;
}

export type HorrorWeightDirection =
  "none" | "single" | "rising" | "falling" | "flat" | "mixed";

/** One declared-or-placed apparatus item's path through the
 *  beats: a sign, rule, refuge, or cost. The resolution fields
 *  mean learned for a rule and paid for a cost, and are always
 *  empty for a sign or refuge, which recur or shelter but are
 *  not resolved. An item the writer declared but no beat tags
 *  has beatCount 0 and null indices — declared, not yet placed. */
export interface HorrorEntityTrack {
  entityId: string;
  /** True when the writer declared this item on the definition. */
  declared: boolean;
  firstTaggedIndex: number | null;
  lastTaggedIndex: number | null;
  /** Beats tagging this item, in any of its tag lists. */
  beatCount: number;
  /** Tagged in a section before / at / after the first resolution. */
  taggedBeforeResolution: boolean;
  taggedAtResolution: boolean;
  taggedAfterResolution: boolean;
  /** First section where this item is learned / paid, as tagged. */
  resolutionIndex: number | null;
  resolutionCount: number;
}

/** One sign's path around the resolution, from beat open-sign
 *  tags. A sign open at the resolution and still open afterwards
 *  is carried past it unexplained, as tagged — a threat faced
 *  with a sign still open is a structure, not a contradiction. */
export interface HorrorOpenSignTrack {
  signId: string;
  firstOpenIndex: number;
  lastOpenIndex: number;
  beatCount: number;
  /** True when tagged open on a resolution beat. */
  openAtResolution: boolean;
  /** True when tagged open in a section after the first resolution. */
  openAfterResolution: boolean;
  declared: boolean;
}

/** One person's knowledge of the threat, from the definition's
 *  declared threatened / knowers / unaware / skeptics /
 *  protectors and the beats' present / threatened / learner /
 *  still-unaware tags. Nobody here knows anything the writer did
 *  not declare or tag. */
export interface HorrorKnowledgeTrack {
  personId: string;
  declaredThreatened: boolean;
  declaredKnower: boolean;
  declaredUnaware: boolean;
  isSkeptic: boolean;
  isProtector: boolean;
  /** First section where a beat tags this person learning. */
  firstLearnIndex: number | null;
  learnCount: number;
  presentCount: number;
  firstPresentIndex: number | null;
  /** Beats tagging this person threatened. */
  threatenedCount: number;
  firstThreatenedIndex: number | null;
  /** True when tagged present on a warning or learning beat. */
  presentAtKnowledge: boolean;
  /** True when tagged present on a contact beat. */
  presentAtContact: boolean;
  /** True when tagged present on a resolution beat. */
  presentAtResolution: boolean;
  stillUnawareCount: number;
  lastStillUnawareIndex: number | null;
}

/** A change in the recorded visibility, in beat order.
 *  Unspecified beats do not break the chain; they are skipped. */
export interface HorrorVisibilityTransition {
  sectionIndex: number;
  sectionId: string;
  from: HorrorVisibility;
  to: HorrorVisibility;
}

export interface HorrorTrack {
  horrorId: string;
  name: string;
  kind: HorrorKind;
  declaredStatus: HorrorStatus;
  scope: HorrorScope;
  scopeLabel: string;
  intendedAudience: HorrorAudience;
  archived: boolean;
  declaredFields: HorrorDeclaredField[];
  missingFields: HorrorDeclaredField[];
  state: HorrorDerivedState;
  resolutionShape: HorrorResolutionShape;
  balance: HorrorBalance;
  spacingClass: HorrorSpacingClass;
  visibilityClass: HorrorVisibilityClass;
  aftermath: HorrorAftermath;
  /** True when declared status and derived state tell different
   *  stories (resolved but no resolution in the beats; planned,
   *  deliberately-unresolved, or deferred but already resolved
   *  in the beats). Described for the writer to settle; neither
   *  record is corrected here. */
  statusMismatch: boolean;
  beats: HorrorPlacedBeat[];
  beatCount: number;
  /** Distinct sections carrying at least one beat. */
  sectionCount: number;
  /** Distinct marked sections / document sections. */
  coverage: number;
  roleMix: HorrorMixEntry<HorrorBeatRole>[];
  visibilityMix: HorrorMixEntry<HorrorVisibility>[];
  audienceMix: HorrorMixEntry<HorrorAudience>[];
  certaintyMix: HorrorMixEntry<HorrorCertainty>[];
  dreadCount: number;
  contactCount: number;
  pressureCount: number;
  respiteCount: number;
  knowledgeCount: number;
  resolutionCount: number;
  confrontationCount: number;
  aftermathCount: number;
  developmentCount: number;
  uneaseCount: number;
  signCount: number;
  warningCount: number;
  disbeliefCount: number;
  isolationCount: number;
  sightingCount: number;
  pursuitCount: number;
  nearMissCount: number;
  harmCount: number;
  refugeCount: number;
  learningCount: number;
  escalationCount: number;
  escapeCount: number;
  containmentCount: number;
  repellingCount: number;
  echoCount: number;
  /** Beats filed confirmed / rumoured / doubted / denied / ambiguous. */
  confirmedCount: number;
  rumouredCount: number;
  doubtedCount: number;
  deniedCount: number;
  ambiguousCertaintyCount: number;
  /** Beats filed shown / hinted-or-ambiguous /
   *  withheld-or-misread — the visibility inputs. */
  shownVisibilityCount: number;
  hintedVisibilityCount: number;
  withheldVisibilityCount: number;
  firstBeatIndex: number | null;
  lastBeatIndex: number | null;
  finalBeatRole: HorrorBeatRole | null;
  firstDreadIndex: number | null;
  firstSignIndex: number | null;
  firstWarningIndex: number | null;
  firstContactIndex: number | null;
  firstSightingIndex: number | null;
  firstHarmIndex: number | null;
  firstRefugeIndex: number | null;
  firstLearningIndex: number | null;
  firstEscalationIndex: number | null;
  firstResolutionIndex: number | null;
  firstResolutionPosition: number | null;
  lastResolutionIndex: number | null;
  firstConfrontationIndex: number | null;
  firstAftermathIndex: number | null;
  /** Visibility, audience, certainty, and weight of the first
   *  resolution beat, as tagged there. */
  resolutionVisibility: HorrorVisibility | null;
  resolutionAudience: HorrorAudience | null;
  resolutionCertainty: HorrorCertainty | null;
  resolutionWeight: HorrorWeight | null;
  /** Declared target beside the placed position; delta is
   *  placed − target (positive = resolution sits later than
   *  declared). Null unless both exist. Described, never scored. */
  targetResolutionPosition: number | null;
  placementDelta: number | null;
  /** First contact − first dread; null unless dread sits at or
   *  before contact. A threat that predates the document may
   *  make contact with no dread seeded at all. */
  dreadToContactSections: number | null;
  dreadToContactShare: number | null;
  /** Words from the start of the first dread section to the
   *  start of the first contact section. Null unless every
   *  section has a word count and the span is measurable. */
  dreadToContactWords: number | null;
  /** First sign to first confrontation, and first contact to
   *  first resolution, when each sits at or before the next. */
  signToConfrontationSections: number | null;
  contactToResolutionSections: number | null;
  /** First harm to the first refuge at or after it; null when
   *  no refuge is tagged at or after the first harm. Harm
   *  without tagged refuge is a structure, not a gap. */
  harmToRefugeSections: number | null;
  firstRefugeAtOrAfterHarmIndex: number | null;
  /** First escalation to the first resolution at or after it. */
  escalationToResolutionSections: number | null;
  /** First aftermath/echo at/after the resolution − resolution. */
  resolutionToEchoSections: number | null;
  /** Last beat − first resolution: how far the document runs
   *  past the resolution in this record's own beats. */
  aftermathTailSections: number | null;
  developmentBeforeResolutionCount: number;
  developmentAfterResolutionCount: number;
  dreadBeforeResolutionCount: number;
  dreadAfterResolutionCount: number;
  contactBeforeResolutionCount: number;
  contactAfterResolutionCount: number;
  pressureBeforeResolutionCount: number;
  pressureAfterResolutionCount: number;
  beatsBeforeResolution: number;
  beatsAfterResolution: number;
  /* Declared-versus-placed apparatus. Placed ids are the union
   * of the relevant beat tag lists (for rules, ruleIds plus
   * learned/broken; for costs, costIds plus paid; for signs,
   * signIds plus openSignIds). All id lists sorted. */
  declaredSignIds: string[];
  placedSignIds: string[];
  unplacedDeclaredSignIds: string[];
  undeclaredPlacedSignIds: string[];
  /** Declared signs placed / declared signs; 0 when none
   *  declared. A placement share, not a grade. */
  signPlacementShare: number;
  signs: HorrorEntityTrack[];
  declaredRuleIds: string[];
  placedRuleIds: string[];
  unplacedDeclaredRuleIds: string[];
  undeclaredPlacedRuleIds: string[];
  rulePlacementShare: number;
  rules: HorrorEntityTrack[];
  /** Rules learned / broken anywhere, and declared-or-placed
   *  rules never learned — still unknown to the cast, as tagged. */
  learnedRuleIds: string[];
  brokenRuleIds: string[];
  unlearnedRuleIds: string[];
  declaredRefugeIds: string[];
  placedRefugeIds: string[];
  unplacedDeclaredRefugeIds: string[];
  undeclaredPlacedRefugeIds: string[];
  refugePlacementShare: number;
  refuges: HorrorEntityTrack[];
  declaredCostIds: string[];
  placedCostIds: string[];
  unplacedDeclaredCostIds: string[];
  undeclaredPlacedCostIds: string[];
  costPlacementShare: number;
  costs: HorrorEntityTrack[];
  paidCostIds: string[];
  unpaidCostIds: string[];
  openSigns: HorrorOpenSignTrack[];
  /** Signs tagged open on a resolution beat / after it. */
  signsOpenAtResolution: string[];
  signsOpenAfterResolution: string[];
  /** First beat whose audience includes the reader and whose
   *  visibility is shown. Misread material never counts. */
  firstReaderShownIndex: number | null;
  firstReaderHintIndex: number | null;
  firstCastShownIndex: number | null;
  firstCastHintIndex: number | null;
  /** Cast-shown − reader-shown: positive means the reader was
   *  given the material before the cast, negative the reverse. */
  readerCastKnowledgeGap: number | null;
  readerShownBeatCount: number;
  castShownBeatCount: number;
  readerHintBeatCount: number;
  castHintBeatCount: number;
  /** True when the intended audience is reached by a shown
   *  resolution beat; null when no resolution or the intended
   *  audience is unspecified. "Nobody" is reached when the
   *  resolution is shown to nobody. */
  intendedAudienceReached: boolean | null;
  knowledge: HorrorKnowledgeTrack[];
  /** People who learn anywhere, in first-learn order. */
  learnerIds: string[];
  /** Declared unaware who are never tagged learning. */
  neverLearnedIds: string[];
  /** Declared knowers who are also declared unaware, and
   *  skeptics/protectors not declared among the knowers —
   *  filing tensions reported, not corrected. */
  knowerAlsoUnawareIds: string[];
  skepticNotKnowerIds: string[];
  protectorNotKnowerIds: string[];
  /** Present-beat links: declared on the definition, tagged on
   *  beats, and their union (all sorted). */
  declaredPresentBeatIds: string[];
  beatPresentBeatIds: string[];
  presentBeatIds: string[];
  /** Resolution/harm beats carrying no present-beat link. */
  unlinkedPresentLinkBeatCount: number;
  /** Marked section indices ascending, gaps between successive
   *  marked sections, and their summary. */
  markedIndices: number[];
  gaps: number[];
  meanGap: number | null;
  maxGap: number | null;
  /** Longest stretch of unmarked sections inside the marked span. */
  longestAbsence: number;
  returns: HorrorReturn[];
  runs: HorrorRun[];
  longestRun: number;
  /** Sections before the first / after the last marked section. */
  leadingSilence: number | null;
  trailingSilence: number | null;
  /** True when a still-looming/active record's trailing silence
   *  meets the dormant threshold. A description, not a deadline. */
  dormant: boolean;
  segmentProfiles: HorrorSegmentProfile[];
  /** Share of beats in each document third. */
  segmentShares: Record<HorrorSegmentId, number>;
  weightTotal: number;
  meanWeight: number | null;
  weightDirection: HorrorWeightDirection;
  visibilityTransitions: HorrorVisibilityTransition[];
  notes: HorrorDepthNote[];
}

export interface AnalyzeHorrorsOptions {
  returnAbsentSections?: number;
  dormantSections?: number;
  resolutionClusterSections?: number;
}

export interface HorrorSectionProfile {
  sectionId: string;
  sectionIndex: number;
  segment: HorrorSegmentId;
  beatCount: number;
  horrorCount: number;
  horrorIds: string[];
  dreadCount: number;
  contactCount: number;
  pressureCount: number;
  respiteCount: number;
  resolutionCount: number;
  aftermathCount: number;
  shownCount: number;
  hintedCount: number;
  withheldCount: number;
}

export type HorrorCooccurrenceRelation =
  "same-section" | "adjacent-sections" | "shared-present-beat"
  | "shared-person";

export interface HorrorCooccurrence {
  aId: string;
  bId: string;
  relation: HorrorCooccurrenceRelation;
  /** Sections / present beats / people shared, by relation. */
  count: number;
  sharedIds: string[];
}

export interface HorrorConcentration {
  /** Shannon entropy (nats) over beat shares; 0 when no beats. */
  entropy: number;
  /** exp(entropy): the effective number of records carrying beats. */
  effectiveCount: number;
  /** Largest single record's share of all beats. */
  topShare: number;
  topHorrorId: string | null;
}

export function horrorConcentration(
  tracks: readonly Pick<HorrorTrack, "horrorId" | "beatCount">[],
): HorrorConcentration {
  const total = tracks.reduce((sum, t) => sum + t.beatCount, 0);
  if (total === 0) {
    return { entropy: 0, effectiveCount: 0, topShare: 0, topHorrorId: null };
  }
  let entropy = 0;
  let top: Pick<HorrorTrack, "horrorId" | "beatCount"> | null = null;
  for (const track of tracks) {
    if (track.beatCount > 0) {
      const p = track.beatCount / total;
      entropy -= p * Math.log(p);
    }
    if (!top || track.beatCount > top.beatCount) top = track;
  }
  return {
    entropy: round4(entropy),
    effectiveCount: round2(Math.exp(entropy)),
    topShare: top ? share(top.beatCount, total) : 0,
    topHorrorId: top && top.beatCount > 0 ? top.horrorId : null,
  };
}

export interface HorrorSpanStats {
  count: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
}

export interface HorrorSpacing {
  /** First-beat-of-kind entries, by section then record id. */
  entries: { horrorId: string; sectionIndex: number; position: number }[];
  /** Section distances between successive entries. */
  gaps: number[];
  stats: HorrorSpanStats;
  /** Pairs of distinct records whose first beats of this kind
   *  sit within the cluster threshold of each other. */
  clusteredPairs: { aId: string; bId: string; distance: number }[];
}

export interface HorrorAnalysis {
  sectionCount: number;
  horrorCount: number;
  activeHorrorCount: number;
  archivedHorrorCount: number;
  beatCount: number;
  markedSectionCount: number;
  coverage: number;
  tracks: HorrorTrack[];
  kindMix: HorrorMixEntry<HorrorKind>[];
  statusMix: HorrorMixEntry<HorrorStatus>[];
  scopeMix: HorrorMixEntry<HorrorScope>[];
  stateMix: HorrorMixEntry<HorrorDerivedState>[];
  resolutionShapeMix: HorrorMixEntry<HorrorResolutionShape>[];
  balanceMix: HorrorMixEntry<HorrorBalance>[];
  spacingMix: HorrorMixEntry<HorrorSpacingClass>[];
  visibilityMix: HorrorMixEntry<HorrorVisibilityClass>[];
  aftermathMix: HorrorMixEntry<HorrorAftermath>[];
  roleMix: HorrorMixEntry<HorrorBeatRole>[];
  beatVisibilityMix: HorrorMixEntry<HorrorVisibility>[];
  beatAudienceMix: HorrorMixEntry<HorrorAudience>[];
  beatCertaintyMix: HorrorMixEntry<HorrorCertainty>[];
  /** Spacing of first dread / first contact / first resolution
   *  beats across records. */
  dreadSpacing: HorrorSpacing;
  contactSpacing: HorrorSpacing;
  resolutionSpacing: HorrorSpacing;
  segmentProfiles: HorrorSegmentProfile[];
  segmentShares: Record<HorrorSegmentId, number>;
  sectionProfiles: HorrorSectionProfile[];
  cooccurrence: HorrorCooccurrence[];
  concentration: HorrorConcentration;
  /** Records with no beats, and still-looming/active records
   *  described as dormant, by id. */
  unplacedIds: string[];
  dormantIds: string[];
  /** Beats dropped as pointing at unknown records/sections. */
  droppedBeatCount: number;
  notes: HorrorDepthNote[];
}

/* ------------------------------------------------------------------ */
/* Analysis                                                            */
/* ------------------------------------------------------------------ */

const sortedIds = (ids: Iterable<string>): string[] => [...new Set(ids)].sort();

const inRoles = (role: HorrorBeatRole, roles: readonly HorrorBeatRole[]): boolean =>
  roles.includes(role);

const audienceIncludesReader = (a: HorrorAudience): boolean =>
  a === "reader" || a === "reader-and-cast";
const audienceIncludesCast = (a: HorrorAudience): boolean =>
  a === "cast" || a === "reader-and-cast";

const firstIndexOf = (
  beats: readonly HorrorPlacedBeat[],
  roles: readonly HorrorBeatRole[],
): number | null => {
  const beat = beats.find((b) => inRoles(b.role, roles));
  return beat ? beat.sectionIndex : null;
};

const spanBetween = (from: number | null, to: number | null): number | null =>
  from !== null && to !== null && to >= from ? to - from : null;

const segmentProfilesOf = (
  beats: readonly HorrorPlacedBeat[],
): HorrorSegmentProfile[] =>
  HORROR_SEGMENTS.map((segment) => {
    const inSegment = beats.filter((b) => b.segment === segment);
    const count = (roles: readonly HorrorBeatRole[]): number =>
      inSegment.filter((b) => inRoles(b.role, roles)).length;
    return {
      segment,
      beatCount: inSegment.length,
      dreadCount: count(HORROR_DREAD_ROLES),
      contactCount: count(HORROR_CONTACT_ROLES),
      pressureCount: count(HORROR_PRESSURE_ROLES),
      respiteCount: count(HORROR_RESPITE_ROLES),
      resolutionCount: count(HORROR_RESOLUTION_ROLES),
      aftermathCount: count(HORROR_AFTERMATH_ROLES),
    };
  });

const segmentSharesOf = (
  profiles: readonly HorrorSegmentProfile[],
): Record<HorrorSegmentId, number> => {
  const total = profiles.reduce((sum, p) => sum + p.beatCount, 0);
  const shares = {} as Record<HorrorSegmentId, number>;
  for (const profile of profiles) {
    shares[profile.segment] = share(profile.beatCount, total);
  }
  return shares;
};

interface EntityPlacement {
  declaredIds: string[];
  placedIds: string[];
  unplacedDeclaredIds: string[];
  undeclaredPlacedIds: string[];
  placementShare: number;
  tracks: HorrorEntityTrack[];
}

const entityPlacement = (
  declared: readonly string[],
  beats: readonly HorrorPlacedBeat[],
  tagsOf: (beat: HorrorPlacedBeat) => string[],
  resolutionTagsOf: (beat: HorrorPlacedBeat) => string[],
  firstResolutionIndex: number | null,
): EntityPlacement => {
  const declaredIds = sortedIds(declared);
  const placedIds = sortedIds(beats.flatMap(tagsOf));
  const declaredSet = new Set(declaredIds);
  const placedSet = new Set(placedIds);
  const tracks = sortedIds([...declaredIds, ...placedIds]).map((entityId) => {
    const tagging = beats.filter((b) => tagsOf(b).includes(entityId));
    const resolving = beats.filter((b) => resolutionTagsOf(b).includes(entityId));
    const indices = tagging.map((b) => b.sectionIndex);
    return {
      entityId,
      declared: declaredSet.has(entityId),
      firstTaggedIndex: indices.length ? Math.min(...indices) : null,
      lastTaggedIndex: indices.length ? Math.max(...indices) : null,
      beatCount: tagging.length,
      taggedBeforeResolution: firstResolutionIndex !== null &&
        indices.some((i) => i < firstResolutionIndex),
      taggedAtResolution: firstResolutionIndex !== null &&
        indices.some((i) => i === firstResolutionIndex),
      taggedAfterResolution: firstResolutionIndex !== null &&
        indices.some((i) => i > firstResolutionIndex),
      resolutionIndex: resolving.length
        ? Math.min(...resolving.map((b) => b.sectionIndex)) : null,
      resolutionCount: resolving.length,
    };
  });
  const placedDeclared = declaredIds.filter((id) => placedSet.has(id)).length;
  return {
    declaredIds,
    placedIds,
    unplacedDeclaredIds: declaredIds.filter((id) => !placedSet.has(id)),
    undeclaredPlacedIds: placedIds.filter((id) => !declaredSet.has(id)),
    placementShare: share(placedDeclared, declaredIds.length),
    tracks,
  };
};

const spanStats = (values: readonly number[]): HorrorSpanStats => {
  if (values.length === 0) {
    return { count: 0, mean: null, median: null, min: null, max: null };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const median = sorted.length % 2 === 1
    ? (sorted[mid] as number)
    : ((sorted[mid - 1] as number) + (sorted[mid] as number)) / 2;
  return {
    count: values.length,
    mean: round2(values.reduce((sum, v) => sum + v, 0) / values.length),
    median: round2(median),
    min: sorted[0] as number,
    max: sorted[sorted.length - 1] as number,
  };
};

const spacingOf = (
  entries: { horrorId: string; sectionIndex: number }[],
  sectionCount: number,
  clusterSections: number,
): HorrorSpacing => {
  const sorted = [...entries].sort((a, b) =>
    a.sectionIndex - b.sectionIndex || a.horrorId.localeCompare(b.horrorId));
  const gaps: number[] = [];
  for (let i = 1; i < sorted.length; i += 1) {
    gaps.push((sorted[i] as typeof sorted[number]).sectionIndex -
      (sorted[i - 1] as typeof sorted[number]).sectionIndex);
  }
  const clusteredPairs: HorrorSpacing["clusteredPairs"] = [];
  for (let i = 0; i < sorted.length; i += 1) {
    for (let j = i + 1; j < sorted.length; j += 1) {
      const a = sorted[i] as typeof sorted[number];
      const b = sorted[j] as typeof sorted[number];
      const distance = b.sectionIndex - a.sectionIndex;
      if (distance > clusterSections) break;
      if (a.horrorId !== b.horrorId) {
        clusteredPairs.push({ aId: a.horrorId, bId: b.horrorId, distance });
      }
    }
  }
  return {
    entries: sorted.map((e) => ({
      ...e,
      position: positionOf(e.sectionIndex, sectionCount),
    })),
    gaps,
    stats: spanStats(gaps),
    clusteredPairs,
  };
};

const cleanOption = (raw: number | undefined, fallback: number): number =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= 0
    ? Math.trunc(raw) : fallback;

export function analyzeHorrors(
  definitions: readonly HorrorDefinition[],
  sections: readonly HorrorSectionRef[],
  beats: readonly HorrorBeat[],
  options: AnalyzeHorrorsOptions = {},
): HorrorAnalysis {
  const returnAbsent = cleanOption(
    options.returnAbsentSections, DEFAULT_HORROR_RETURN_ABSENT_SECTIONS);
  const dormantSections = cleanOption(
    options.dormantSections, DEFAULT_HORROR_DORMANT_SECTIONS);
  const clusterSections = cleanOption(
    options.resolutionClusterSections,
    DEFAULT_HORROR_RESOLUTION_CLUSTER_SECTIONS);
  const sectionIndexById = new Map(sections.map((s, i) => [s.id, i]));
  const { beats: keptBeats, dropped } =
    pruneHorrorBeats(beats, definitions, sections);
  const allWordCounts = sections.length > 0 &&
    sections.every((s) => s.wordCount !== null);
  const wordPrefix: number[] = [0];
  for (const section of sections) {
    wordPrefix.push((wordPrefix[wordPrefix.length - 1] as number) +
      (section.wordCount ?? 0));
  }
  const wordSpan = (from: number | null, to: number | null): number | null =>
    allWordCounts && from !== null && to !== null && to >= from
      ? (wordPrefix[to] as number) - (wordPrefix[from] as number) : null;

  const tracks: HorrorTrack[] = definitions.map((definition) => {
    const placed: HorrorPlacedBeat[] = keptBeats
      .filter((b) => b.horrorId === definition.id)
      .map((b) => {
        const sectionIndex = sectionIndexById.get(b.sectionId) as number;
        return {
          ...b,
          sectionIndex,
          segment: horrorSegmentOf(sectionIndex, sections.length),
        };
      })
      .sort((a, b) => a.sectionIndex - b.sectionIndex ||
        (ROLE_RANK.get(a.role) as number) - (ROLE_RANK.get(b.role) as number));
    const countRoles = (roles: readonly HorrorBeatRole[]): number =>
      placed.filter((b) => inRoles(b.role, roles)).length;
    const countRole = (role: HorrorBeatRole): number =>
      placed.filter((b) => b.role === role).length;
    const dreadCount = countRoles(HORROR_DREAD_ROLES);
    const contactCount = countRoles(HORROR_CONTACT_ROLES);
    const pressureCount = countRoles(HORROR_PRESSURE_ROLES);
    const respiteCount = countRoles(HORROR_RESPITE_ROLES);
    const knowledgeCount = countRoles(HORROR_KNOWLEDGE_ROLES);
    const resolutionCount = countRoles(HORROR_RESOLUTION_ROLES);
    const aftermathCount = countRoles(HORROR_AFTERMATH_ROLES);
    const markedIndices = sortedIds(placed.map((b) => String(b.sectionIndex)))
      .map(Number).sort((a, b) => a - b);
    const firstBeatIndex = markedIndices.length ? (markedIndices[0] as number) : null;
    const lastBeatIndex = markedIndices.length
      ? (markedIndices[markedIndices.length - 1] as number) : null;
    const firstDreadIndex = firstIndexOf(placed, HORROR_DREAD_ROLES);
    const firstContactIndex = firstIndexOf(placed, HORROR_CONTACT_ROLES);
    const firstResolutionIndex = firstIndexOf(placed, HORROR_RESOLUTION_ROLES);
    const resolutionBeats = placed.filter(
      (b) => inRoles(b.role, HORROR_RESOLUTION_ROLES));
    const firstResolutionBeat = resolutionBeats[0] ?? null;
    const lastResolutionIndex = resolutionBeats.length
      ? Math.max(...resolutionBeats.map((b) => b.sectionIndex)) : null;
    const hasBeatAfterResolution = firstResolutionIndex !== null &&
      placed.some((b) => b.sectionIndex > firstResolutionIndex);
    const state = deriveHorrorState({
      hasDread: dreadCount > 0,
      hasContact: contactCount > 0,
      hasPressure: pressureCount > 0,
      hasRespite: respiteCount > 0,
      hasKnowledge: knowledgeCount > 0,
      hasResolution: resolutionCount > 0,
      hasBeatAfterResolution,
      beatCount: placed.length,
    });
    const declared = horrorDeclaredFields(definition);
    const resolvedStatuses: HorrorStatus[] = [
      "confronted", "contained", "escaped", "resolved",
    ];
    const statusMismatch =
      (resolvedStatuses.includes(definition.status) && resolutionCount === 0) ||
      (["planned", "deliberately-unresolved", "deferred"]
        .includes(definition.status) && resolutionCount > 0) ||
      (definition.status === "seeded" && contactCount > 0);
    const shownVisibilityCount = placed.filter(
      (b) => b.visibility === "shown").length;
    const hintedVisibilityCount = placed.filter(
      (b) => b.visibility === "hinted" || b.visibility === "ambiguous").length;
    const withheldVisibilityCount = placed.filter(
      (b) => b.visibility === "withheld" || b.visibility === "misread").length;

    const signPlacement = entityPlacement(
      definition.declaredSignIds, placed,
      (b) => [...b.signIds, ...b.openSignIds], () => [],
      firstResolutionIndex);
    const rulePlacement = entityPlacement(
      definition.declaredRuleIds, placed,
      (b) => [...b.ruleIds, ...b.learnedRuleIds, ...b.brokenRuleIds],
      (b) => b.learnedRuleIds, firstResolutionIndex);
    const refugePlacement = entityPlacement(
      definition.declaredRefugeIds, placed,
      (b) => b.refugeIds, () => [], firstResolutionIndex);
    const costPlacement = entityPlacement(
      definition.declaredCostIds, placed,
      (b) => [...b.costIds, ...b.paidCostIds],
      (b) => b.paidCostIds, firstResolutionIndex);
    const learnedRuleIds = sortedIds(placed.flatMap((b) => b.learnedRuleIds));
    const brokenRuleIds = sortedIds(placed.flatMap((b) => b.brokenRuleIds));
    const paidCostIds = sortedIds(placed.flatMap((b) => b.paidCostIds));

    const openSignIdsAll = sortedIds(placed.flatMap((b) => b.openSignIds));
    const openSigns: HorrorOpenSignTrack[] = openSignIdsAll.map((signId) => {
      const tagging = placed.filter((b) => b.openSignIds.includes(signId));
      const indices = tagging.map((b) => b.sectionIndex);
      return {
        signId,
        firstOpenIndex: Math.min(...indices),
        lastOpenIndex: Math.max(...indices),
        beatCount: tagging.length,
        openAtResolution: tagging.some(
          (b) => inRoles(b.role, HORROR_RESOLUTION_ROLES)),
        openAfterResolution: firstResolutionIndex !== null &&
          indices.some((i) => i > firstResolutionIndex),
        declared: definition.declaredSignIds.includes(signId),
      };
    });

    const readerShown = placed.filter((b) =>
      audienceIncludesReader(b.audience) && b.visibility === "shown");
    const readerHints = placed.filter((b) =>
      audienceIncludesReader(b.audience) &&
      (b.visibility === "hinted" || b.visibility === "ambiguous"));
    const castShown = placed.filter((b) =>
      audienceIncludesCast(b.audience) && b.visibility === "shown");
    const castHints = placed.filter((b) =>
      audienceIncludesCast(b.audience) &&
      (b.visibility === "hinted" || b.visibility === "ambiguous"));
    const firstReaderShownIndex = readerShown.length
      ? Math.min(...readerShown.map((b) => b.sectionIndex)) : null;
    const firstCastShownIndex = castShown.length
      ? Math.min(...castShown.map((b) => b.sectionIndex)) : null;

    let intendedAudienceReached: boolean | null = null;
    if (definition.intendedAudience !== "unspecified" && firstResolutionBeat) {
      const shownResolutions = resolutionBeats.filter(
        (b) => b.visibility === "shown");
      intendedAudienceReached = shownResolutions.some((b) => {
        if (definition.intendedAudience === "nobody") {
          return b.audience === "nobody";
        }
        if (definition.intendedAudience === "reader") {
          return audienceIncludesReader(b.audience);
        }
        if (definition.intendedAudience === "cast") {
          return audienceIncludesCast(b.audience);
        }
        return b.audience === "reader-and-cast";
      });
    }

    const personIds = sortedIds([
      ...definition.threatenedIds, ...definition.knowerIds,
      ...definition.unawareIds, ...definition.skepticIds,
      ...definition.protectorIds,
      ...placed.flatMap((b) => [
        ...b.presentIds, ...b.threatenedIds, ...b.learnerIds,
        ...b.stillUnawareIds,
      ]),
    ]);
    const knowledge: HorrorKnowledgeTrack[] = personIds.map((personId) => {
      const present = placed.filter((b) => b.presentIds.includes(personId));
      const threatened = placed.filter((b) => b.threatenedIds.includes(personId));
      const learning = placed.filter((b) => b.learnerIds.includes(personId));
      const stillUnaware = placed.filter(
        (b) => b.stillUnawareIds.includes(personId));
      return {
        personId,
        declaredThreatened: definition.threatenedIds.includes(personId),
        declaredKnower: definition.knowerIds.includes(personId),
        declaredUnaware: definition.unawareIds.includes(personId),
        isSkeptic: definition.skepticIds.includes(personId),
        isProtector: definition.protectorIds.includes(personId),
        firstLearnIndex: learning.length
          ? Math.min(...learning.map((b) => b.sectionIndex)) : null,
        learnCount: learning.length,
        presentCount: present.length,
        firstPresentIndex: present.length
          ? Math.min(...present.map((b) => b.sectionIndex)) : null,
        threatenedCount: threatened.length,
        firstThreatenedIndex: threatened.length
          ? Math.min(...threatened.map((b) => b.sectionIndex)) : null,
        presentAtKnowledge: present.some(
          (b) => inRoles(b.role, HORROR_KNOWLEDGE_ROLES)),
        presentAtContact: present.some(
          (b) => inRoles(b.role, HORROR_CONTACT_ROLES)),
        presentAtResolution: present.some(
          (b) => inRoles(b.role, HORROR_RESOLUTION_ROLES)),
        stillUnawareCount: stillUnaware.length,
        lastStillUnawareIndex: stillUnaware.length
          ? Math.max(...stillUnaware.map((b) => b.sectionIndex)) : null,
      };
    });
    const learnerIds = knowledge
      .filter((k) => k.firstLearnIndex !== null)
      .sort((a, b) => (a.firstLearnIndex as number) -
        (b.firstLearnIndex as number) || a.personId.localeCompare(b.personId))
      .map((k) => k.personId);

    const gaps: number[] = [];
    for (let i = 1; i < markedIndices.length; i += 1) {
      gaps.push((markedIndices[i] as number) - (markedIndices[i - 1] as number));
    }
    const returns: HorrorReturn[] = [];
    for (let i = 1; i < markedIndices.length; i += 1) {
      const absent = (markedIndices[i] as number) -
        (markedIndices[i - 1] as number) - 1;
      if (absent >= returnAbsent && absent > 0) {
        const sectionIndex = markedIndices[i] as number;
        returns.push({
          sectionIndex,
          sectionId: (sections[sectionIndex] as HorrorSectionRef).id,
          absentSections: absent,
        });
      }
    }
    const runs: HorrorRun[] = [];
    for (const index of markedIndices) {
      const last = runs[runs.length - 1];
      if (last && index === last.endIndex + 1) {
        last.endIndex = index;
        last.length += 1;
      } else {
        runs.push({ startIndex: index, endIndex: index, length: 1 });
      }
    }
    const trailingSilence = lastBeatIndex !== null && sections.length > 0
      ? sections.length - 1 - lastBeatIndex : null;
    const live = !definition.archived && definition.status !== "discarded";
    const dormantExempt = ["contained", "escaped", "resolved",
      "deliberately-unresolved", "deferred"].includes(definition.status);
    const dormant = live && !dormantExempt && trailingSilence !== null &&
      trailingSilence >= dormantSections &&
      (definition.status === "looming" || definition.status === "active" ||
        state === "active" || state === "contact-without-resolution" ||
        state === "pressure-without-contact");

    const firstHarmIndex = firstIndexOf(placed, ["harm"]);
    const refugeAtOrAfterHarm = firstHarmIndex === null ? null
      : placed.find((b) => b.role === "refuge" &&
          b.sectionIndex >= firstHarmIndex)?.sectionIndex ?? null;
    const firstEscalationIndex = firstIndexOf(placed, ["escalation"]);
    const resolutionAtOrAfterEscalation = firstEscalationIndex === null ? null
      : resolutionBeats.find(
          (b) => b.sectionIndex >= firstEscalationIndex)?.sectionIndex ?? null;
    const echoAtOrAfterResolution = firstResolutionIndex === null ? null
      : placed.find((b) => inRoles(b.role, HORROR_AFTERMATH_ROLES) &&
          b.sectionIndex >= firstResolutionIndex)?.sectionIndex ?? null;
    const beforeResolution = (roles: readonly HorrorBeatRole[]): number =>
      firstResolutionIndex === null ? 0
        : placed.filter((b) => inRoles(b.role, roles) &&
            b.sectionIndex < firstResolutionIndex).length;
    const afterResolution = (roles: readonly HorrorBeatRole[]): number =>
      firstResolutionIndex === null ? 0
        : placed.filter((b) => inRoles(b.role, roles) &&
            b.sectionIndex > firstResolutionIndex).length;

    const weightTotal = placed.reduce((sum, b) => sum + b.weight, 0);
    let weightDirection: HorrorWeightDirection = "none";
    if (placed.length === 1) {
      weightDirection = "single";
    } else if (placed.length > 1) {
      const half = Math.floor(placed.length / 2);
      const firstHalf = placed.slice(0, half);
      const secondHalf = placed.slice(placed.length - half);
      const meanOf = (list: readonly HorrorPlacedBeat[]): number =>
        list.reduce((sum, b) => sum + b.weight, 0) / list.length;
      const diff = meanOf(secondHalf) - meanOf(firstHalf);
      if (placed.every((b) => b.weight === (placed[0] as HorrorPlacedBeat).weight)) {
        weightDirection = "flat";
      } else if (diff >= 0.5) {
        weightDirection = "rising";
      } else if (diff <= -0.5) {
        weightDirection = "falling";
      } else {
        weightDirection = "mixed";
      }
    }

    const visibilityTransitions: HorrorVisibilityTransition[] = [];
    let lastVisibility: HorrorVisibility | null = null;
    for (const beat of placed) {
      if (beat.visibility === "unspecified") continue;
      if (lastVisibility !== null && beat.visibility !== lastVisibility) {
        visibilityTransitions.push({
          sectionIndex: beat.sectionIndex,
          sectionId: beat.sectionId,
          from: lastVisibility,
          to: beat.visibility,
        });
      }
      lastVisibility = beat.visibility;
    }

    const notes: HorrorDepthNote[] = [];
    const note = (
      code: string, severity: "warn" | "info", message: string,
    ): void => {
      notes.push({ code, severity, message, refId: definition.id });
    };
    if (placed.length === 0) {
      note("horror-unplaced", "info",
        `"${definition.name}" is declared with no beats placed yet.`);
    }
    if (statusMismatch) {
      note("horror-status-mismatch", "info",
        `"${definition.name}" is declared "${definition.status}" while its beats derive "${state}"; both records are kept for the writer to settle.`);
    }
    if (dormant) {
      note("horror-dormant", "info",
        `"${definition.name}" has been silent for ${trailingSilence} trailing sections while filed as still in play.`);
    }
    const knowerAlsoUnawareIds = sortedIds(definition.knowerIds.filter(
      (id) => definition.unawareIds.includes(id)));
    if (knowerAlsoUnawareIds.length > 0) {
      note("horror-knower-also-unaware", "warn",
        `"${definition.name}" declares ${knowerAlsoUnawareIds.join(", ")} as both knowing and unaware.`);
    }
    const learnerAlsoUnaware = placed.filter((b) =>
      b.learnerIds.some((id) => b.stillUnawareIds.includes(id)));
    if (learnerAlsoUnaware.length > 0) {
      note("horror-learner-also-unaware", "warn",
        `"${definition.name}" tags someone as both learning and still unaware in the same beat (${learnerAlsoUnaware.map((b) => b.sectionId).join(", ")}).`);
    }
    const undeclaredPlaced = [
      ...signPlacement.undeclaredPlacedIds.map((id) => `sign ${id}`),
      ...rulePlacement.undeclaredPlacedIds.map((id) => `rule ${id}`),
      ...refugePlacement.undeclaredPlacedIds.map((id) => `refuge ${id}`),
      ...costPlacement.undeclaredPlacedIds.map((id) => `cost ${id}`),
    ];
    if (undeclaredPlaced.length > 0) {
      note("horror-undeclared-placed", "info",
        `"${definition.name}" places undeclared apparatus: ${undeclaredPlaced.join(", ")}.`);
    }
    if (firstResolutionIndex !== null && firstDreadIndex === null &&
        firstContactIndex === null) {
      note("horror-resolution-without-build", "info",
        `"${definition.name}" is resolved with no dread or contact beat tagged before it; described as filed.`);
    }
    if (intendedAudienceReached === false) {
      note("horror-intended-audience-not-reached", "info",
        `No shown resolution beat of "${definition.name}" reaches its intended audience (${definition.intendedAudience}).`);
    }

    const profiles = segmentProfilesOf(placed);
    const firstResolutionPosition = firstResolutionIndex === null ? null
      : positionOf(firstResolutionIndex, sections.length);
    return {
      horrorId: definition.id,
      name: definition.name,
      kind: definition.kind,
      declaredStatus: definition.status,
      scope: definition.scope,
      scopeLabel: definition.scopeLabel,
      intendedAudience: definition.intendedAudience,
      archived: definition.archived,
      declaredFields: declared.declared,
      missingFields: declared.missing,
      state,
      resolutionShape: classifyHorrorResolutionShape({
        sectionCount: sections.length,
        beatCount: placed.length,
        resolutionIndex: firstResolutionIndex,
      }),
      balance: classifyHorrorBalance({
        beatCount: placed.length, dreadCount, contactCount,
        pressureCount, respiteCount,
      }),
      spacingClass: classifyHorrorSpacing({ markedIndices }),
      visibilityClass: classifyHorrorVisibility({
        beatCount: placed.length,
        shownCount: shownVisibilityCount,
        hintedCount: hintedVisibilityCount,
        withheldCount: withheldVisibilityCount,
      }),
      aftermath: classifyHorrorAftermath({
        beatCount: placed.length,
        resolutionIndex: firstResolutionIndex,
        lastBeatIndex,
        firstBeatIndex,
      }),
      statusMismatch,
      beats: placed,
      beatCount: placed.length,
      sectionCount: markedIndices.length,
      coverage: share(markedIndices.length, sections.length),
      roleMix: mixOf(placed.map((b) => b.role), HORROR_BEAT_ROLES),
      visibilityMix: mixOf(placed.map((b) => b.visibility), HORROR_VISIBILITIES),
      audienceMix: mixOf(placed.map((b) => b.audience), HORROR_AUDIENCES),
      certaintyMix: mixOf(placed.map((b) => b.certainty), HORROR_CERTAINTIES),
      dreadCount, contactCount, pressureCount, respiteCount,
      knowledgeCount, resolutionCount,
      confrontationCount: countRole("confrontation"),
      aftermathCount,
      developmentCount: countRoles(HORROR_DEVELOPMENT_ROLES),
      uneaseCount: countRole("unease"),
      signCount: countRole("sign"),
      warningCount: countRole("warning"),
      disbeliefCount: countRole("disbelief"),
      isolationCount: countRole("isolation"),
      sightingCount: countRole("sighting"),
      pursuitCount: countRole("pursuit"),
      nearMissCount: countRole("near-miss"),
      harmCount: countRole("harm"),
      refugeCount: countRole("refuge"),
      learningCount: countRole("learning"),
      escalationCount: countRole("escalation"),
      escapeCount: countRole("escape"),
      containmentCount: countRole("containment"),
      repellingCount: countRole("repelling"),
      echoCount: countRole("echo"),
      confirmedCount: placed.filter((b) => b.certainty === "confirmed").length,
      rumouredCount: placed.filter((b) => b.certainty === "rumoured").length,
      doubtedCount: placed.filter((b) => b.certainty === "doubted").length,
      deniedCount: placed.filter((b) => b.certainty === "denied").length,
      ambiguousCertaintyCount: placed.filter(
        (b) => b.certainty === "ambiguous").length,
      shownVisibilityCount, hintedVisibilityCount, withheldVisibilityCount,
      firstBeatIndex, lastBeatIndex,
      finalBeatRole: placed.length
        ? (placed[placed.length - 1] as HorrorPlacedBeat).role : null,
      firstDreadIndex,
      firstSignIndex: firstIndexOf(placed, ["sign"]),
      firstWarningIndex: firstIndexOf(placed, ["warning"]),
      firstContactIndex,
      firstSightingIndex: firstIndexOf(placed, ["sighting"]),
      firstHarmIndex,
      firstRefugeIndex: firstIndexOf(placed, ["refuge"]),
      firstLearningIndex: firstIndexOf(placed, ["learning"]),
      firstEscalationIndex,
      firstResolutionIndex, firstResolutionPosition, lastResolutionIndex,
      firstConfrontationIndex: firstIndexOf(placed, ["confrontation"]),
      firstAftermathIndex: firstIndexOf(placed, HORROR_AFTERMATH_ROLES),
      resolutionVisibility: firstResolutionBeat?.visibility ?? null,
      resolutionAudience: firstResolutionBeat?.audience ?? null,
      resolutionCertainty: firstResolutionBeat?.certainty ?? null,
      resolutionWeight: firstResolutionBeat?.weight ?? null,
      targetResolutionPosition: definition.targetResolutionPosition,
      placementDelta: firstResolutionPosition !== null &&
          definition.targetResolutionPosition !== null
        ? round2(firstResolutionPosition - definition.targetResolutionPosition)
        : null,
      dreadToContactSections: spanBetween(firstDreadIndex, firstContactIndex),
      dreadToContactShare: (() => {
        const span = spanBetween(firstDreadIndex, firstContactIndex);
        return span === null || sections.length <= 1 ? null
          : round4(span / (sections.length - 1));
      })(),
      dreadToContactWords: wordSpan(firstDreadIndex, firstContactIndex),
      signToConfrontationSections: spanBetween(
        firstIndexOf(placed, ["sign"]), firstIndexOf(placed, ["confrontation"])),
      contactToResolutionSections: spanBetween(
        firstContactIndex, firstResolutionIndex),
      harmToRefugeSections: spanBetween(firstHarmIndex, refugeAtOrAfterHarm),
      firstRefugeAtOrAfterHarmIndex: refugeAtOrAfterHarm,
      escalationToResolutionSections: spanBetween(
        firstEscalationIndex, resolutionAtOrAfterEscalation),
      resolutionToEchoSections: spanBetween(
        firstResolutionIndex, echoAtOrAfterResolution),
      aftermathTailSections: firstResolutionIndex !== null &&
          lastBeatIndex !== null
        ? lastBeatIndex - firstResolutionIndex : null,
      developmentBeforeResolutionCount:
        beforeResolution(HORROR_DEVELOPMENT_ROLES),
      developmentAfterResolutionCount:
        afterResolution(HORROR_DEVELOPMENT_ROLES),
      dreadBeforeResolutionCount: beforeResolution(HORROR_DREAD_ROLES),
      dreadAfterResolutionCount: afterResolution(HORROR_DREAD_ROLES),
      contactBeforeResolutionCount: beforeResolution(HORROR_CONTACT_ROLES),
      contactAfterResolutionCount: afterResolution(HORROR_CONTACT_ROLES),
      pressureBeforeResolutionCount: beforeResolution(HORROR_PRESSURE_ROLES),
      pressureAfterResolutionCount: afterResolution(HORROR_PRESSURE_ROLES),
      beatsBeforeResolution: firstResolutionIndex === null ? 0
        : placed.filter((b) => b.sectionIndex < firstResolutionIndex).length,
      beatsAfterResolution: firstResolutionIndex === null ? 0
        : placed.filter((b) => b.sectionIndex > firstResolutionIndex).length,
      declaredSignIds: signPlacement.declaredIds,
      placedSignIds: signPlacement.placedIds,
      unplacedDeclaredSignIds: signPlacement.unplacedDeclaredIds,
      undeclaredPlacedSignIds: signPlacement.undeclaredPlacedIds,
      signPlacementShare: signPlacement.placementShare,
      signs: signPlacement.tracks,
      declaredRuleIds: rulePlacement.declaredIds,
      placedRuleIds: rulePlacement.placedIds,
      unplacedDeclaredRuleIds: rulePlacement.unplacedDeclaredIds,
      undeclaredPlacedRuleIds: rulePlacement.undeclaredPlacedIds,
      rulePlacementShare: rulePlacement.placementShare,
      rules: rulePlacement.tracks,
      learnedRuleIds, brokenRuleIds,
      unlearnedRuleIds: sortedIds(
        [...rulePlacement.declaredIds, ...rulePlacement.placedIds]
          .filter((id) => !learnedRuleIds.includes(id))),
      declaredRefugeIds: refugePlacement.declaredIds,
      placedRefugeIds: refugePlacement.placedIds,
      unplacedDeclaredRefugeIds: refugePlacement.unplacedDeclaredIds,
      undeclaredPlacedRefugeIds: refugePlacement.undeclaredPlacedIds,
      refugePlacementShare: refugePlacement.placementShare,
      refuges: refugePlacement.tracks,
      declaredCostIds: costPlacement.declaredIds,
      placedCostIds: costPlacement.placedIds,
      unplacedDeclaredCostIds: costPlacement.unplacedDeclaredIds,
      undeclaredPlacedCostIds: costPlacement.undeclaredPlacedIds,
      costPlacementShare: costPlacement.placementShare,
      costs: costPlacement.tracks,
      paidCostIds,
      unpaidCostIds: sortedIds(
        [...costPlacement.declaredIds, ...costPlacement.placedIds]
          .filter((id) => !paidCostIds.includes(id))),
      openSigns,
      signsOpenAtResolution: sortedIds(openSigns
        .filter((s) => s.openAtResolution).map((s) => s.signId)),
      signsOpenAfterResolution: sortedIds(openSigns
        .filter((s) => s.openAfterResolution).map((s) => s.signId)),
      firstReaderShownIndex,
      firstReaderHintIndex: readerHints.length
        ? Math.min(...readerHints.map((b) => b.sectionIndex)) : null,
      firstCastShownIndex,
      firstCastHintIndex: castHints.length
        ? Math.min(...castHints.map((b) => b.sectionIndex)) : null,
      readerCastKnowledgeGap: firstReaderShownIndex !== null &&
          firstCastShownIndex !== null
        ? firstCastShownIndex - firstReaderShownIndex : null,
      readerShownBeatCount: readerShown.length,
      castShownBeatCount: castShown.length,
      readerHintBeatCount: readerHints.length,
      castHintBeatCount: castHints.length,
      intendedAudienceReached,
      knowledge,
      learnerIds,
      neverLearnedIds: sortedIds(definition.unawareIds.filter(
        (id) => !learnerIds.includes(id))),
      knowerAlsoUnawareIds,
      skepticNotKnowerIds: sortedIds(definition.skepticIds.filter(
        (id) => !definition.knowerIds.includes(id))),
      protectorNotKnowerIds: sortedIds(definition.protectorIds.filter(
        (id) => !definition.knowerIds.includes(id))),
      declaredPresentBeatIds: sortedIds(definition.linkedPresentBeatIds),
      beatPresentBeatIds: sortedIds(placed.flatMap((b) => b.presentBeatIds)),
      presentBeatIds: sortedIds([
        ...definition.linkedPresentBeatIds,
        ...placed.flatMap((b) => b.presentBeatIds),
      ]),
      unlinkedPresentLinkBeatCount: placed.filter((b) =>
        inRoles(b.role, HORROR_PRESENT_LINK_ROLES) &&
        b.presentBeatIds.length === 0).length,
      markedIndices, gaps,
      meanGap: gaps.length
        ? round2(gaps.reduce((sum, g) => sum + g, 0) / gaps.length) : null,
      maxGap: gaps.length ? Math.max(...gaps) : null,
      longestAbsence: gaps.length
        ? Math.max(0, ...gaps.map((g) => g - 1)) : 0,
      returns, runs,
      longestRun: runs.length ? Math.max(...runs.map((r) => r.length)) : 0,
      leadingSilence: firstBeatIndex,
      trailingSilence,
      dormant,
      segmentProfiles: profiles,
      segmentShares: segmentSharesOf(profiles),
      weightTotal,
      meanWeight: placed.length ? round2(weightTotal / placed.length) : null,
      weightDirection,
      visibilityTransitions,
      notes,
    };
  });

  const allPlaced = tracks.flatMap((t) => t.beats);
  const sectionProfiles: HorrorSectionProfile[] = sections.map((section, i) => {
    const inSection = allPlaced.filter((b) => b.sectionIndex === i);
    const count = (roles: readonly HorrorBeatRole[]): number =>
      inSection.filter((b) => inRoles(b.role, roles)).length;
    return {
      sectionId: section.id,
      sectionIndex: i,
      segment: horrorSegmentOf(i, sections.length),
      beatCount: inSection.length,
      horrorCount: new Set(inSection.map((b) => b.horrorId)).size,
      horrorIds: sortedIds(inSection.map((b) => b.horrorId)),
      dreadCount: count(HORROR_DREAD_ROLES),
      contactCount: count(HORROR_CONTACT_ROLES),
      pressureCount: count(HORROR_PRESSURE_ROLES),
      respiteCount: count(HORROR_RESPITE_ROLES),
      resolutionCount: count(HORROR_RESOLUTION_ROLES),
      aftermathCount: count(HORROR_AFTERMATH_ROLES),
      shownCount: inSection.filter((b) => b.visibility === "shown").length,
      hintedCount: inSection.filter(
        (b) => b.visibility === "hinted" || b.visibility === "ambiguous").length,
      withheldCount: inSection.filter(
        (b) => b.visibility === "withheld" || b.visibility === "misread").length,
    };
  });

  const cooccurrence: HorrorCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i += 1) {
    for (let j = i + 1; j < tracks.length; j += 1) {
      const a = tracks[i] as HorrorTrack;
      const b = tracks[j] as HorrorTrack;
      const bSections = new Set(b.markedIndices);
      const sharedSections = a.markedIndices.filter((x) => bSections.has(x));
      if (sharedSections.length > 0) {
        cooccurrence.push({
          aId: a.horrorId, bId: b.horrorId, relation: "same-section",
          count: sharedSections.length,
          sharedIds: sharedSections.map(
            (x) => (sections[x] as HorrorSectionRef).id),
        });
      }
      let adjacentPairs = 0;
      const adjacentIds = new Set<string>();
      for (const x of a.markedIndices) {
        for (const y of b.markedIndices) {
          if (Math.abs(x - y) === 1) {
            adjacentPairs += 1;
            adjacentIds.add((sections[x] as HorrorSectionRef).id);
            adjacentIds.add((sections[y] as HorrorSectionRef).id);
          }
        }
      }
      if (adjacentPairs > 0) {
        cooccurrence.push({
          aId: a.horrorId, bId: b.horrorId,
          relation: "adjacent-sections", count: adjacentPairs,
          sharedIds: sortedIds(adjacentIds),
        });
      }
      const sharedPresent = a.presentBeatIds.filter(
        (id) => b.presentBeatIds.includes(id));
      if (sharedPresent.length > 0) {
        cooccurrence.push({
          aId: a.horrorId, bId: b.horrorId,
          relation: "shared-present-beat", count: sharedPresent.length,
          sharedIds: sharedPresent,
        });
      }
      const aPeople = new Set(a.knowledge.map((k) => k.personId));
      const sharedPeople = sortedIds(
        b.knowledge.map((k) => k.personId).filter((id) => aPeople.has(id)));
      if (sharedPeople.length > 0) {
        cooccurrence.push({
          aId: a.horrorId, bId: b.horrorId, relation: "shared-person",
          count: sharedPeople.length, sharedIds: sharedPeople,
        });
      }
    }
  }

  const notes: HorrorDepthNote[] = [];
  const nameCounts = new Map<string, string[]>();
  for (const definition of definitions) {
    const key = horrorNameKey(definition.name);
    nameCounts.set(key, [...(nameCounts.get(key) ?? []), definition.id]);
  }
  for (const [key, ids] of nameCounts) {
    if (ids.length > 1) {
      notes.push({
        code: "horror-duplicate-name", severity: "warn",
        message: `${ids.length} horror records share the name "${key}" (${ids.join(", ")}).`,
        refId: ids[0] as string,
      });
    }
  }
  if (dropped.length > 0) {
    notes.push({
      code: "horror-dropped-beats", severity: "warn",
      message: `${dropped.length} horror beat(s) point at unknown records or sections and were dropped from the analysis.`,
      refId: null,
    });
  }
  if (sections.length === 0 && definitions.length > 0) {
    notes.push({
      code: "horror-no-sections", severity: "info",
      message: "Horror records are declared but no sections were supplied, so no beats can be placed.",
      refId: null,
    });
  }
  const resolutionSpacing = spacingOf(
    tracks.filter((t) => t.firstResolutionIndex !== null)
      .map((t) => ({
        horrorId: t.horrorId,
        sectionIndex: t.firstResolutionIndex as number,
      })),
    sections.length, clusterSections);
  if (resolutionSpacing.clusteredPairs.length > 0) {
    notes.push({
      code: "horror-resolution-cluster", severity: "info",
      message: `${resolutionSpacing.clusteredPairs.length} pair(s) of first resolutions sit within ${clusterSections} section(s) of each other.`,
      refId: null,
    });
  }
  notes.push(...tracks.flatMap((t) => t.notes));

  const profiles = segmentProfilesOf(allPlaced);
  const markedSectionCount = sectionProfiles.filter(
    (p) => p.beatCount > 0).length;
  return {
    sectionCount: sections.length,
    horrorCount: definitions.length,
    activeHorrorCount: definitions.filter((d) => !d.archived).length,
    archivedHorrorCount: definitions.filter((d) => d.archived).length,
    beatCount: allPlaced.length,
    markedSectionCount,
    coverage: share(markedSectionCount, sections.length),
    tracks,
    kindMix: mixOf(definitions.map((d) => d.kind), HORROR_KINDS),
    statusMix: mixOf(definitions.map((d) => d.status), HORROR_STATUSES),
    scopeMix: mixOf(definitions.map((d) => d.scope), HORROR_SCOPES),
    stateMix: mixOf(tracks.map((t) => t.state), HORROR_DERIVED_STATES),
    resolutionShapeMix: mixOf(
      tracks.map((t) => t.resolutionShape), HORROR_RESOLUTION_SHAPES),
    balanceMix: mixOf(tracks.map((t) => t.balance), HORROR_BALANCES),
    spacingMix: mixOf(tracks.map((t) => t.spacingClass), HORROR_SPACING_CLASSES),
    visibilityMix: mixOf(
      tracks.map((t) => t.visibilityClass), HORROR_VISIBILITY_CLASSES),
    aftermathMix: mixOf(tracks.map((t) => t.aftermath), HORROR_AFTERMATHS),
    roleMix: mixOf(allPlaced.map((b) => b.role), HORROR_BEAT_ROLES),
    beatVisibilityMix: mixOf(
      allPlaced.map((b) => b.visibility), HORROR_VISIBILITIES),
    beatAudienceMix: mixOf(allPlaced.map((b) => b.audience), HORROR_AUDIENCES),
    beatCertaintyMix: mixOf(
      allPlaced.map((b) => b.certainty), HORROR_CERTAINTIES),
    dreadSpacing: spacingOf(
      tracks.filter((t) => t.firstDreadIndex !== null)
        .map((t) => ({
          horrorId: t.horrorId, sectionIndex: t.firstDreadIndex as number,
        })),
      sections.length, clusterSections),
    contactSpacing: spacingOf(
      tracks.filter((t) => t.firstContactIndex !== null)
        .map((t) => ({
          horrorId: t.horrorId, sectionIndex: t.firstContactIndex as number,
        })),
      sections.length, clusterSections),
    resolutionSpacing,
    segmentProfiles: profiles,
    segmentShares: segmentSharesOf(profiles),
    sectionProfiles,
    cooccurrence,
    concentration: horrorConcentration(tracks),
    unplacedIds: tracks.filter((t) => t.beatCount === 0).map((t) => t.horrorId),
    dormantIds: tracks.filter((t) => t.dormant).map((t) => t.horrorId),
    droppedBeatCount: dropped.length,
    notes,
  };
}

export function horrorTrackFor(
  analysis: HorrorAnalysis,
  horrorId: string,
): HorrorTrack | null {
  return analysis.tracks.find((t) => t.horrorId === horrorId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles, report, comparison                                  */
/* ------------------------------------------------------------------ */

export type HorrorGroupBy = "kind" | "status" | "scope" | "chapter";

export interface HorrorGroupProfile {
  groupBy: HorrorGroupBy;
  groupId: string;
  horrorCount: number;
  beatCount: number;
  markedSectionCount: number;
  dreadCount: number;
  contactCount: number;
  pressureCount: number;
  respiteCount: number;
  resolutionCount: number;
  aftermathCount: number;
  horrorIds: string[];
}

/** Group beats by a definition axis (kind/status/scope) or by
 *  the chapter their sections belong to. Chapter groups count
 *  distinct records per chapter; definition-axis groups count
 *  the records filed under that value, beats included. */
export function horrorGroupProfiles(
  analysis: HorrorAnalysis,
  sections: readonly HorrorSectionRef[],
  groupBy: HorrorGroupBy,
): HorrorGroupProfile[] {
  const groups = new Map<string, HorrorGroupProfile>();
  const ensure = (groupId: string): HorrorGroupProfile => {
    let group = groups.get(groupId);
    if (!group) {
      group = {
        groupBy, groupId, horrorCount: 0, beatCount: 0,
        markedSectionCount: 0, dreadCount: 0, contactCount: 0,
        pressureCount: 0, respiteCount: 0, resolutionCount: 0,
        aftermathCount: 0, horrorIds: [],
      };
      groups.set(groupId, group);
    }
    return group;
  };
  const addBeat = (group: HorrorGroupProfile, beat: HorrorPlacedBeat): void => {
    group.beatCount += 1;
    if (inRoles(beat.role, HORROR_DREAD_ROLES)) group.dreadCount += 1;
    if (inRoles(beat.role, HORROR_CONTACT_ROLES)) group.contactCount += 1;
    if (inRoles(beat.role, HORROR_PRESSURE_ROLES)) group.pressureCount += 1;
    if (inRoles(beat.role, HORROR_RESPITE_ROLES)) group.respiteCount += 1;
    if (inRoles(beat.role, HORROR_RESOLUTION_ROLES)) group.resolutionCount += 1;
    if (inRoles(beat.role, HORROR_AFTERMATH_ROLES)) group.aftermathCount += 1;
  };
  if (groupBy === "chapter") {
    const chapterOf = (index: number): string =>
      (sections[index] as HorrorSectionRef | undefined)?.chapterId || "";
    const markedByChapter = new Map<string, Set<number>>();
    for (const track of analysis.tracks) {
      const chaptersSeen = new Set<string>();
      for (const beat of track.beats) {
        const chapterId = chapterOf(beat.sectionIndex);
        const group = ensure(chapterId);
        addBeat(group, beat);
        if (!chaptersSeen.has(chapterId)) {
          chaptersSeen.add(chapterId);
          group.horrorIds.push(track.horrorId);
        }
        const marked = markedByChapter.get(chapterId) ?? new Set<number>();
        marked.add(beat.sectionIndex);
        markedByChapter.set(chapterId, marked);
      }
    }
    for (const group of groups.values()) {
      group.horrorIds = sortedIds(group.horrorIds);
      group.horrorCount = group.horrorIds.length;
      group.markedSectionCount =
        markedByChapter.get(group.groupId)?.size ?? 0;
    }
  } else {
    for (const track of analysis.tracks) {
      const groupId = groupBy === "kind" ? track.kind
        : groupBy === "status" ? track.declaredStatus : track.scope;
      const group = ensure(groupId);
      group.horrorIds.push(track.horrorId);
      for (const beat of track.beats) addBeat(group, beat);
      group.markedSectionCount += track.sectionCount;
    }
    for (const group of groups.values()) {
      group.horrorIds = sortedIds(group.horrorIds);
      group.horrorCount = group.horrorIds.length;
    }
  }
  return [...groups.values()].sort((a, b) =>
    b.beatCount - a.beatCount || a.groupId.localeCompare(b.groupId));
}

export interface HorrorDepthInput {
  definitions: readonly HorrorDefinition[];
  sections: readonly HorrorSectionRef[];
  beats: readonly HorrorBeat[];
  options?: AnalyzeHorrorsOptions;
}

export interface HorrorDepthReport {
  analysis: HorrorAnalysis;
  kindProfiles: HorrorGroupProfile[];
  statusProfiles: HorrorGroupProfile[];
  scopeProfiles: HorrorGroupProfile[];
  chapterProfiles: HorrorGroupProfile[];
}

export function buildHorrorDepthReport(
  input: HorrorDepthInput,
): HorrorDepthReport {
  const analysis = analyzeHorrors(
    input.definitions, input.sections, input.beats, input.options);
  return {
    analysis,
    kindProfiles: horrorGroupProfiles(analysis, input.sections, "kind"),
    statusProfiles: horrorGroupProfiles(analysis, input.sections, "status"),
    scopeProfiles: horrorGroupProfiles(analysis, input.sections, "scope"),
    chapterProfiles: horrorGroupProfiles(analysis, input.sections, "chapter"),
  };
}

export interface HorrorTrackDelta {
  horrorId: string;
  beatCountDelta: number;
  sectionCountDelta: number;
  dreadCountDelta: number;
  contactCountDelta: number;
  resolutionCountDelta: number;
  stateBefore: HorrorDerivedState;
  stateAfter: HorrorDerivedState;
  stateChanged: boolean;
  firstResolutionIndexBefore: number | null;
  firstResolutionIndexAfter: number | null;
}

export interface HorrorAnalysisComparison {
  addedIds: string[];
  removedIds: string[];
  commonIds: string[];
  beatCountDelta: number;
  markedSectionCountDelta: number;
  deltas: HorrorTrackDelta[];
  stateChanges: HorrorTrackDelta[];
}

/** Compare two analyses (e.g. before/after a revision pass).
 *  Deltas are after − before; described, never graded. */
export function compareHorrorAnalyses(
  before: HorrorAnalysis,
  after: HorrorAnalysis,
): HorrorAnalysisComparison {
  const beforeById = new Map(before.tracks.map((t) => [t.horrorId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.horrorId, t]));
  const addedIds = sortedIds(
    [...afterById.keys()].filter((id) => !beforeById.has(id)));
  const removedIds = sortedIds(
    [...beforeById.keys()].filter((id) => !afterById.has(id)));
  const commonIds = sortedIds(
    [...beforeById.keys()].filter((id) => afterById.has(id)));
  const deltas: HorrorTrackDelta[] = commonIds.map((horrorId) => {
    const b = beforeById.get(horrorId) as HorrorTrack;
    const a = afterById.get(horrorId) as HorrorTrack;
    return {
      horrorId,
      beatCountDelta: a.beatCount - b.beatCount,
      sectionCountDelta: a.sectionCount - b.sectionCount,
      dreadCountDelta: a.dreadCount - b.dreadCount,
      contactCountDelta: a.contactCount - b.contactCount,
      resolutionCountDelta: a.resolutionCount - b.resolutionCount,
      stateBefore: b.state,
      stateAfter: a.state,
      stateChanged: b.state !== a.state,
      firstResolutionIndexBefore: b.firstResolutionIndex,
      firstResolutionIndexAfter: a.firstResolutionIndex,
    };
  });
  return {
    addedIds,
    removedIds,
    commonIds,
    beatCountDelta: after.beatCount - before.beatCount,
    markedSectionCountDelta:
      after.markedSectionCount - before.markedSectionCount,
    deltas,
    stateChanges: deltas.filter((d) => d.stateChanged),
  };
}
