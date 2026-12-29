// VersoPad — comedy depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like horrorDepth.ts / romanceDepth.ts /
// mysteryDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists comedy
// definitions and beats and owns undo; views render derivations.
//
// A comedy record here is a writer-declared COMIC THREAD: a running
// gag, a misunderstanding, a piece of wordplay, a character trait
// played for laughs, or any other thread the writer files as
// comedy. The record holds what the writer declares — the premise,
// the setup and the payoff they intend, the comic rule or refrain,
// how it escalates or varies, whom it is aimed at, who is in on
// the joke, who is not, who performs it, who witnesses it, and
// where in the document the payoff is meant to land. Writer-tagged
// beats record where the thread actually appears in the draft:
// setups, plants, misunderstandings, escalations, repetitions,
// variations, misdirection, reversals, punchlines, payoffs,
// callbacks, tags, reactions, aftermath, and echoes. Each beat
// also records, as the writer judges it, how visible the material
// is (shown / hinted / withheld / misread / ambiguous), whom it
// reaches (reader, cast, both, nobody), whether it is filed as
// recognized, unrecognized, or misrecognized, which declared
// setups / payoffs / callbacks / props / phrases it touches,
// which setups it resolves, which payoffs it pays, who is
// present, who performs, who is the target, who gets it or learns
// the truth there, who is still not in on it, which setups are
// still open in that section, and which present beats it touches.
//
// Nothing is inferred from manuscript text: a thread is comedy
// here because the writer declared it, not because a scene reads
// funny; a setup is a setup because the writer declared or tagged
// it, not because a detail looks plantable; nobody is "in on the
// joke" unless the writer declared or tagged them so; and whether
// a payoff lands, a callback is noticed, or a misunderstanding is
// ever cleared up is whatever the writer filed — this module
// never settles it. Evidence snippets are stored as given and
// never scanned. Declared-but-never-placed setups and
// placed-but-never-declared payoffs are reported side by side,
// neither record overwriting the other.
//
// Deliberately distinct from its neighbours:
//   - foreshadowDepth.ts tracks promises and their payoffs in
//     general. A comic setup is one case of it, filed here by
//     the joke it serves (linkedForeshadowIds).
//   - revealDepth.ts tracks withheld knowledge in general. Who
//     is in on the joke is one case of it, filed here against
//     the thread it concerns (linkedRevealIds).
//   - conflictDepth.ts tracks oppositions. A misunderstanding
//     here is filed by the comedy it drives, there by the
//     opposition it creates (linkedConflictIds).
//   - climaxDepth.ts tracks declared peaks. A payoff may land
//     on one; the joke and the peak are different records
//     (linkedClimaxIds).
//   - dialogueDepth.ts tracks spoken exchange. Banter here is
//     filed by its setup/payoff shape, there as dialogue.
//
// Descriptive, never graded, and deliberately no composite
// comedy measure, no funniness rating, and no verdict on whether
// a joke should be explained, repeated, paid off, or cut: a setup
// with no payoff, a payoff with no setup, a callback nobody is
// tagged as recognizing, repetition without variation, a
// misunderstanding never cleared up, and a thread deliberately
// left unpaid are all structures. Each record gets separate,
// inspectable derivations — declared shape, beat roles,
// declared-versus-placed setups / payoffs / callbacks / props /
// phrases, setups resolved and still open, who is in on it and
// who gets it when, setup-to-payoff and payoff-to-callback spans,
// payoff placement against the writer's own target,
// setup/development/payoff/aftermath balance, visibility balance,
// setups open at the payoff and carried past it, gaps and runs —
// and the portfolio gets kind/status/scope mixes, setup / payoff
// / callback spacing, segment balance, co-occurrence, and
// concentration. No shape is presented as better than another;
// "paid off" and "deliberately unpaid" are the writer's filing
// decisions, not verdicts this module reaches.
//
// Heuristics, stated plainly: beat roles fall into setup /
// development / payoff / aftermath groups (see COMEDY_SETUP_ROLES
// and friends) and the derived state is read off which groups are
// present; payoff shape names the third of the document the first
// payoff beat (punchline, payoff, or callback) falls in, with the
// final section called terminal; balance, spacing, visibility,
// and aftermath classes use documented thresholds over beat
// counts and section spans (see classifyComedyBalance /
// classifyComedySpacing / classifyComedyVisibility /
// classifyComedyAftermath); setup, payoff, and callback spacing
// are the section distances between successive records' first
// beats of that kind; segment balance splits sections into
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
// audience, recognition, and weight are writer judgements
// recorded per beat, never measured from the text. Section order
// is the order the caller supplies (draft order); a payoff before
// any setup, a callback before the setup it calls back to, and an
// echo before the thread is seeded are described as exactly that,
// since a cold open, a gag that predates the document, and a
// return the reader is trusted to file may all intend it.
//
// PRIVACY: same limit as codex.ts — callers must not compute or
// store comedy data for locked private documents.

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

export interface ComedyDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Comedy record/section the note is about, when there is one. */
  refId: string | null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies (descriptive catalogs)                                 */
/* ------------------------------------------------------------------ */

export interface ComedyVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** What form of comic thread is declared. Closed vocabulary so
 *  mixes are comparable; "unspecified" is a legitimate
 *  declaration, not a missing one. No kind ranks above another,
 *  and none asserts the material is funny. */
export const COMEDY_KINDS = [
  "running-gag", "callback-chain", "misunderstanding",
  "mistaken-identity", "wordplay", "physical", "character-trait",
  "situational", "satire", "absurd", "deadpan", "banter",
  "visual", "unspecified",
] as const;
export type ComedyKind = (typeof COMEDY_KINDS)[number];

export const COMEDY_KIND_DEFS: readonly ComedyVocabDef<ComedyKind>[] = [
  { id: "running-gag", name: "Running gag", description: "A joke, prop, phrase, or situation the writer means to return to across the document." },
  { id: "callback-chain", name: "Callback chain", description: "Later beats filed as calling back to earlier ones, each return carrying the earlier setup with it." },
  { id: "misunderstanding", name: "Misunderstanding", description: "Someone has the wrong end of something, and the comedy runs on the gap." },
  { id: "mistaken-identity", name: "Mistaken identity", description: "Someone or something is taken for someone or something else, as the writer declares it." },
  { id: "wordplay", name: "Wordplay", description: "Puns, double meanings, malapropisms, or language itself as the mechanism." },
  { id: "physical", name: "Physical", description: "Bodies, props, timing, and slapstick: the comedy is in what happens, not what is said." },
  { id: "character-trait", name: "Character trait", description: "A declared trait — vanity, literal-mindedness, a fatal hobby — played for comedy wherever it appears." },
  { id: "situational", name: "Situational", description: "The arrangement of circumstances is the joke: who is where, with what, at the worst moment." },
  { id: "satire", name: "Satire", description: "A target outside the scene — an institution, a fashion, a type — filed as what the comedy aims at." },
  { id: "absurd", name: "Absurd", description: "Logic deliberately broken or stretched past sense, as the writer declares it." },
  { id: "deadpan", name: "Deadpan", description: "Understatement and a straight face: the comedy is in the refusal to react." },
  { id: "banter", name: "Banter", description: "Exchange as comedy: topping, teasing, and rhythm between speakers." },
  { id: "visual", name: "Visual", description: "What the reader is shown — a tableau, a costume, a sight gag — filed as the mechanism." },
  { id: "unspecified", name: "Unspecified", description: "A comic thread is declared, kind not recorded. It still counts." },
];

export function comedyKindById(id: string): ComedyVocabDef<ComedyKind> | null {
  return COMEDY_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's declared filing state for the thread. Kept
 *  beside — never overwritten by — the state derived from beats;
 *  a record declared "paid-off" with no payoff beat is reported
 *  as exactly that mismatch, for the writer to settle.
 *  "Deliberately unpaid" is a complete design, not an unfinished
 *  one: some setups are the joke precisely because they hang. */
export const COMEDY_STATUSES = [
  "planned", "seeded", "building", "active", "paid-off",
  "deliberately-unpaid", "deferred", "discarded", "unspecified",
] as const;
export type ComedyStatus = (typeof COMEDY_STATUSES)[number];

export const COMEDY_STATUS_DEFS: readonly ComedyVocabDef<ComedyStatus>[] = [
  { id: "planned", name: "Planned", description: "Declared before (or without yet) appearing in the draft." },
  { id: "seeded", name: "Seeded", description: "The setup is on the page; the payoff is still ahead, or held off." },
  { id: "building", name: "Building", description: "Escalating, repeating, or varying toward a payoff the writer means to reach." },
  { id: "active", name: "Active", description: "In play in the draft, whatever stage the thread has reached." },
  { id: "paid-off", name: "Paid off", description: "The writer considers the setup paid in the draft, in whatever way they file as paid." },
  { id: "deliberately-unpaid", name: "Deliberately unpaid", description: "The setup is left hanging by design in this document; the hanging itself is the point." },
  { id: "deferred", name: "Deferred", description: "Deliberately pushed past this document or instalment." },
  { id: "discarded", name: "Discarded", description: "Deliberately set aside. The record stays readable; discarding is a decision, not a deletion." },
  { id: "unspecified", name: "Unspecified", description: "No declared state; the beats speak for themselves." },
];

export function comedyStatusById(id: string): ComedyVocabDef<ComedyStatus> | null {
  return COMEDY_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/** Where the thread sits in the document's structure. A whole
 *  document's running gag and one duo's private joke can share a
 *  section without being the same record. */
export const COMEDY_SCOPES = [
  "document", "storyline", "character", "duo", "ensemble",
  "place", "episode", "song", "unspecified",
] as const;
export type ComedyScope = (typeof COMEDY_SCOPES)[number];

export const COMEDY_SCOPE_DEFS: readonly ComedyVocabDef<ComedyScope>[] = [
  { id: "document", name: "Document", description: "A comic thread running through the whole piece." },
  { id: "storyline", name: "Storyline", description: "A thread inside one plotline; name it in the scope label." },
  { id: "character", name: "Character", description: "One character's comedy, wherever in the document it follows them." },
  { id: "duo", name: "Duo", description: "A pair's shared mechanism: straight and comic, rivals, old friends." },
  { id: "ensemble", name: "Ensemble", description: "The cast as a whole carries it; no single performer owns the thread." },
  { id: "place", name: "Place", description: "A location's comedy, felt by whoever walks into it." },
  { id: "episode", name: "Episode", description: "The thread behind one episode, chapter-arc, or instalment." },
  { id: "song", name: "Song", description: "The joke a song keeps returning to: what the refrain is doing." },
  { id: "unspecified", name: "Unspecified", description: "Scope not recorded; the thread still counts." },
];

export function comedyScopeById(id: string): ComedyVocabDef<ComedyScope> | null {
  return COMEDY_SCOPE_DEFS.find((d) => d.id === id) ?? null;
}

/** The role a tagged beat plays in the thread, in canonical
 *  setup-to-echo order (the order beats sort by inside one
 *  section). A record need not use every role, or use them in
 *  this order across sections — order here is a sorting
 *  convention, not a template, and no role is a required step
 *  toward any other. */
export const COMEDY_BEAT_ROLES = [
  "setup", "plant", "misunderstanding",
  "escalation", "repetition", "variation", "misdirection",
  "reversal",
  "punchline", "payoff", "callback",
  "tag", "reaction", "aftermath", "echo",
  "unspecified",
] as const;
export type ComedyBeatRole = (typeof COMEDY_BEAT_ROLES)[number];

export const COMEDY_BEAT_ROLE_DEFS: readonly ComedyVocabDef<ComedyBeatRole>[] = [
  { id: "setup", name: "Setup", description: "The premise, expectation, or information a later beat will spend, as the writer files it." },
  { id: "plant", name: "Plant", description: "A detail placed quietly — a prop, a phrase, a habit — meant to be available later." },
  { id: "misunderstanding", name: "Misunderstanding", description: "Someone takes something the wrong way here, and the gap opens." },
  { id: "escalation", name: "Escalation", description: "The situation grows larger, costlier, or harder to walk back, as filed." },
  { id: "repetition", name: "Repetition", description: "The gag, phrase, or situation recurs, filed as a return rather than a new joke." },
  { id: "variation", name: "Variation", description: "The return with a twist: same mechanism, changed terms." },
  { id: "misdirection", name: "Misdirection", description: "Attention is pointed one way while the thread prepares another." },
  { id: "reversal", name: "Reversal", description: "Expectations flip: the hunter is hunted, the expert is exposed, the plan inverts." },
  { id: "punchline", name: "Punchline", description: "The line or moment the setup was aiming at, as the writer tags it." },
  { id: "payoff", name: "Payoff", description: "A declared setup is spent here — the plant used, the misunderstanding cashed." },
  { id: "callback", name: "Callback", description: "An earlier setup or payoff is deliberately recalled here." },
  { id: "tag", name: "Tag", description: "One more beat on the joke after the payoff: the extra line, the button." },
  { id: "reaction", name: "Reaction", description: "Someone's response carries the comedy here — a face, a pause, a refusal to react." },
  { id: "aftermath", name: "Aftermath", description: "A beat that happens because of what the joke did: consequences, cleanup, fallout." },
  { id: "echo", name: "Echo", description: "The thread recurs later at lower volume: a phrase reused, a prop glimpsed." },
  { id: "unspecified", name: "Unspecified", description: "Part of this thread, role not recorded." },
];

export function comedyBeatRoleById(id: string): ComedyVocabDef<ComedyBeatRole> | null {
  return COMEDY_BEAT_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** Roles that open the thread: premise and plants. */
export const COMEDY_SETUP_ROLES: readonly ComedyBeatRole[] = [
  "setup", "plant", "misunderstanding",
];
/** Roles that work the thread without paying it off. */
export const COMEDY_DEVELOPMENT_ROLES: readonly ComedyBeatRole[] = [
  "escalation", "repetition", "variation", "misdirection", "reversal",
];
/** Roles that spend a setup. */
export const COMEDY_PAYOFF_ROLES: readonly ComedyBeatRole[] = [
  "punchline", "payoff", "callback",
];
/** The direct spending, short of its recall. */
export const COMEDY_PUNCHLINE_ROLES: readonly ComedyBeatRole[] = [
  "punchline", "payoff",
];
/** Roles that recall an earlier beat. */
export const COMEDY_CALLBACK_ROLES: readonly ComedyBeatRole[] = ["callback"];
/** Roles where the document lives with the joke. */
export const COMEDY_AFTERMATH_ROLES: readonly ComedyBeatRole[] = [
  "tag", "reaction", "aftermath", "echo",
];
/** Roles that move who is in on the joke. */
export const COMEDY_KNOWLEDGE_ROLES: readonly ComedyBeatRole[] = [
  "misunderstanding", "reversal", "payoff",
];
/** Roles that tie the thread to a present beat by their nature. */
export const COMEDY_PRESENT_LINK_ROLES: readonly ComedyBeatRole[] = [
  "punchline", "payoff",
];

/** How visible the material is at a beat, as the writer judges
 *  it — recorded separately from the role so a payoff can still
 *  be withheld from everyone and a setup can be misread in plain
 *  sight. */
export const COMEDY_VISIBILITIES = [
  "shown", "hinted", "withheld", "misread", "ambiguous",
  "unspecified",
] as const;
export type ComedyVisibility = (typeof COMEDY_VISIBILITIES)[number];

export const COMEDY_VISIBILITY_DEFS: readonly ComedyVocabDef<ComedyVisibility>[] = [
  { id: "shown", name: "Shown", description: "The material itself is on the page here, available to whomever the audience names." },
  { id: "hinted", name: "Hinted", description: "Only the outline is given: that something is being set up, not what." },
  { id: "withheld", name: "Withheld", description: "The material is pointedly not given here, though the beat turns on it." },
  { id: "misread", name: "Misread", description: "Given, but read wrongly — by the cast, the reader, or both, as the writer files it." },
  { id: "ambiguous", name: "Ambiguous", description: "Given in a form that supports more than one reading, and filed as doing so." },
  { id: "unspecified", name: "Unspecified", description: "Visibility not recorded for this beat." },
];

export function comedyVisibilityById(id: string): ComedyVocabDef<ComedyVisibility> | null {
  return COMEDY_VISIBILITY_DEFS.find((d) => d.id === id) ?? null;
}

/** Whom a beat's material reaches, as the writer judges it. The
 *  reader being in on what the cast is not (and the reverse) is
 *  a structure this axis exists to make visible. */
export const COMEDY_AUDIENCES = [
  "reader", "cast", "reader-and-cast", "nobody", "unspecified",
] as const;
export type ComedyAudience = (typeof COMEDY_AUDIENCES)[number];

export const COMEDY_AUDIENCE_DEFS: readonly ComedyVocabDef<ComedyAudience>[] = [
  { id: "reader", name: "Reader", description: "The material reaches the reader; the cast in the scene does not get it." },
  { id: "cast", name: "Cast", description: "Characters get it here; the reader is kept outside the telling." },
  { id: "reader-and-cast", name: "Reader and cast", description: "Reader and characters receive the material together, in the same beat." },
  { id: "nobody", name: "Nobody", description: "The beat turns on the thread and gives its material to no one: pure withholding." },
  { id: "unspecified", name: "Unspecified", description: "Audience not recorded for this beat." },
];

export function comedyAudienceById(id: string): ComedyVocabDef<ComedyAudience> | null {
  return COMEDY_AUDIENCE_DEFS.find((d) => d.id === id) ?? null;
}

/** Whether the beat is filed as recognized — the setup noticed,
 *  the callback caught, the misunderstanding seen for what it
 *  is — as the writer judges it. Recognition is recorded, never
 *  settled here: an unrecognized callback may be the design, a
 *  recognized one may be filed as landing flat, and ambiguous
 *  is a complete filing. */
export const COMEDY_RECOGNITIONS = [
  "recognized", "unrecognized", "misrecognized", "ambiguous",
  "unspecified",
] as const;
export type ComedyRecognition = (typeof COMEDY_RECOGNITIONS)[number];

export const COMEDY_RECOGNITION_DEFS: readonly ComedyVocabDef<ComedyRecognition>[] = [
  { id: "recognized", name: "Recognized", description: "Filed as caught here: whomever the audience names registers the setup, return, or truth." },
  { id: "unrecognized", name: "Unrecognized", description: "Filed as passing unnoticed by whomever the audience names, by design or otherwise." },
  { id: "misrecognized", name: "Misrecognized", description: "Noticed, but taken for something else — the wrong setup recalled, the wrong lesson learned." },
  { id: "ambiguous", name: "Ambiguous", description: "Filed as supporting more than one account of who caught what." },
  { id: "unspecified", name: "Unspecified", description: "Recognition not recorded for this beat." },
];

export function comedyRecognitionById(id: string): ComedyVocabDef<ComedyRecognition> | null {
  return COMEDY_RECOGNITION_DEFS.find((d) => d.id === id) ?? null;
}

/** Writer-judged weight of a beat in the thread. */
export type ComedyWeight = 1 | 2 | 3;
export const COMEDY_WEIGHTS: readonly ComedyWeight[] = [1, 2, 3];

export const COMEDY_WEIGHT_DEFS: readonly {
  weight: ComedyWeight;
  name: string;
  description: string;
}[] = [
  { weight: 1, name: "Light", description: "A touch: a plant glimpsed, an echo of the gag." },
  { weight: 2, name: "Standard", description: "A working beat of setup, escalation, or reaction." },
  { weight: 3, name: "Load-bearing", description: "The beat the thread stands or falls on — often the payoff itself." },
];

export function clampComedyWeight(raw: unknown): ComedyWeight | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  const n = Math.trunc(raw);
  return n === 1 || n === 2 || n === 3 ? n : null;
}

export const MAX_COMEDIES = 300;
export const MAX_COMEDY_LINKS = 50;

/** Default absence (in whole sections) before a beat after a gap
 *  counts as a return rather than a continuation. */
export const DEFAULT_COMEDY_RETURN_ABSENT_SECTIONS = 2;
/** Trailing sections after a still-seeded/building/active
 *  record's last beat before it is described as dormant. A
 *  description threshold, not a deadline: a paid-off,
 *  deliberately unpaid, or deferred thread is exempt, since
 *  silence is its design. */
export const DEFAULT_COMEDY_DORMANT_SECTIONS = 3;
/** Section distance at or under which two distinct records'
 *  first payoffs count as clustered — payoffs landing in one
 *  stretch of document, by design or by pile-up. */
export const DEFAULT_COMEDY_PAYOFF_CLUSTER_SECTIONS = 1;

/* ------------------------------------------------------------------ */
/* Definitions (writer-declared comic threads)                         */
/* ------------------------------------------------------------------ */

export interface ComedyDefinition {
  id: string;
  /** Writer's name for the thread ("The ladder", "Never say
   *  'fine'"). Names are the writer's; the record assumes
   *  nothing from them. */
  name: string;
  kind: ComedyKind;
  /** Writer's declared filing state; see COMEDY_STATUSES. */
  status: ComedyStatus;
  scope: ComedyScope;
  /** Which character/duo/… the scope names; "" for the
   *  document as a whole or when unrecorded. */
  scopeLabel: string;
  /** The comic premise, in the writer's words. Empty is
   *  allowed — a named thread may be declared before its
   *  premise is decided. */
  premiseLabel: string;
  /** The setup the writer declares, in their words — what is
   *  planted, promised, or misunderstood. */
  setupLabel: string;
  /** The payoff the writer declares, in their words — which may
   *  be "never" and still be a complete declaration. */
  payoffLabel: string;
  /** The comic rule the writer declares ("he can never admit
   *  he is lost", "the ladder only appears when unmentioned"). */
  ruleLabel: string;
  /** The refrain, catchphrase, or recurring form, as declared. */
  refrainLabel: string;
  /** How the writer means it to escalate or vary, in their words. */
  escalationLabel: string;
  /** Whom or what the comedy is aimed at, as declared — a
   *  character, an institution, the teller themselves. */
  targetLabel: string;
  /** How the writer means the payoff to arrive, in their words
   *  ("the ladder is finally needed", "never paid"). */
  intendedPayoff: string;
  /** When it is meant to land, in the writer's words. */
  payoffTimingLabel: string;
  /** Whom the payoff is meant to reach; see COMEDY_AUDIENCES.
   *  "nobody" is a complete intention. */
  intendedAudience: ComedyAudience;
  /** What rides on the thread: what the misunderstanding costs,
   *  what being found out would mean. */
  stakes: string;
  /** What changes when the setup is paid or the truth is out —
   *  for the cast, the reader, or both, as declared. */
  whatChangesWhenPaid: string;
  /** Free notes: why this thread, what must not surface early. */
  notes: string;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Where the writer means the first payoff to sit, as a 0..1
   *  position across the document's sections; null when
   *  undeclared. The placed payoff's distance from this target
   *  is described, never graded. */
  targetPayoffPosition: number | null;
  /** Opaque ids of setups the writer declares for this thread.
   *  Beats tag which setup they touch or resolve;
   *  declared-but-unplaced and placed-but-undeclared are both
   *  reported. */
  declaredSetupIds: string[];
  /** Opaque ids of payoffs the writer declares. Beats tag which
   *  payoffs they touch or pay. */
  declaredPayoffIds: string[];
  /** Opaque ids of callbacks the writer declares: earlier beats
   *  or setups meant to be recalled. */
  declaredCallbackIds: string[];
  /** Opaque ids of props the writer declares for the thread. */
  declaredPropIds: string[];
  /** Opaque ids of phrases/refrains the writer declares. */
  declaredPhraseIds: string[];
  /** Opaque ids of people the writer declares as performing the
   *  comedy (telling, doing, embodying it). */
  performerIds: string[];
  /** Opaque ids of people the writer declares as the target —
   *  the butt of the joke, as filed, which may be the performer. */
  targetIds: string[];
  /** Opaque ids of people already in on the joke when the
   *  document opens, as declared. */
  knowerIds: string[];
  /** Opaque ids of people not in on it, as declared. */
  unawareIds: string[];
  /** Opaque ids of people declared as straight/witness figures:
   *  present for the comedy without performing it. A witness not
   *  declared among the knowers is reported, since witnessing
   *  what one is not in on is a structure worth seeing. */
  witnessIds: string[];
  /** Opaque ids of present-tense beats this thread is declared
   *  to feed. Beats may also link present beats section by
   *  section; the union is reported, sources kept apart. */
  linkedPresentBeatIds: string[];
  /** Opaque links to codex entities / character records the
   *  thread concerns, beyond performers and targets. */
  linkedCharacterIds: string[];
  /** Opaque links to conflictDepth oppositions this drives. */
  linkedConflictIds: string[];
  /** Opaque links to mysteryDepth questions this thread holds. */
  linkedMysteryIds: string[];
  /** Opaque links to revealDepth secrets its knowledge carries. */
  linkedRevealIds: string[];
  /** Opaque links to climaxDepth peaks a payoff lands on. */
  linkedClimaxIds: string[];
  /** Opaque links to arcDepth character arcs this thread tests. */
  linkedArcIds: string[];
  /** Opaque links to foreshadowDepth promises these setups pay. */
  linkedForeshadowIds: string[];
  /** Opaque links to settingDepth places this thread belongs to. */
  linkedSettingIds: string[];
  /** Opaque links to endingDepth candidates this thread feeds. */
  linkedEndingIds: string[];
  /** Retired records stay readable and keep their beats;
   *  archiving is a filing decision, not a deletion. */
  archived: boolean;
  createdAt: number;
  updatedAt: number;
}

/** Fields the declared-shape checklist inspects. A checklist, not
 *  a grade — a planned thread may legitimately declare almost
 *  nothing beyond its name. */
export const COMEDY_DECLARED_FIELDS = [
  "kind", "status", "scope", "premiseLabel", "setupLabel",
  "payoffLabel", "ruleLabel", "refrainLabel", "escalationLabel",
  "targetLabel", "intendedPayoff", "payoffTimingLabel",
  "intendedAudience", "stakes", "whatChangesWhenPaid",
  "targetPayoffPosition", "notes", "setups", "payoffs",
  "callbacks", "props", "phrases", "performers", "targets",
  "knowers", "unaware", "witnesses", "presentBeatLinks", "links",
] as const;
export type ComedyDeclaredField = (typeof COMEDY_DECLARED_FIELDS)[number];

export const comedyNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

const cleanTargetPosition = (raw: unknown): number | null =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= 0 && raw <= 1
    ? round2(raw) : null;

export function sanitizeComedyDefinition(raw: unknown): ComedyDefinition | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 200);
  if (!id || !name) return null;
  return {
    id,
    name,
    kind: pickVocab(raw.kind, COMEDY_KINDS, "unspecified"),
    status: pickVocab(raw.status, COMEDY_STATUSES, "unspecified"),
    scope: pickVocab(raw.scope, COMEDY_SCOPES, "unspecified"),
    scopeLabel: cleanText(raw.scopeLabel, 200),
    premiseLabel: cleanText(raw.premiseLabel, 1000),
    setupLabel: cleanText(raw.setupLabel, 1000),
    payoffLabel: cleanText(raw.payoffLabel, 1000),
    ruleLabel: cleanText(raw.ruleLabel, 1000),
    refrainLabel: cleanText(raw.refrainLabel, 1000),
    escalationLabel: cleanText(raw.escalationLabel, 1000),
    targetLabel: cleanText(raw.targetLabel, 1000),
    intendedPayoff: cleanText(raw.intendedPayoff, 1000),
    payoffTimingLabel: cleanText(raw.payoffTimingLabel, 200),
    intendedAudience: pickVocab(raw.intendedAudience, COMEDY_AUDIENCES, "unspecified"),
    stakes: cleanText(raw.stakes, 1000),
    whatChangesWhenPaid: cleanText(raw.whatChangesWhenPaid, 1000),
    notes: cleanText(raw.notes, 2000),
    colorToken: cleanText(raw.colorToken, 64),
    targetPayoffPosition: cleanTargetPosition(raw.targetPayoffPosition),
    declaredSetupIds: cleanIdList(raw.declaredSetupIds, MAX_COMEDY_LINKS),
    declaredPayoffIds: cleanIdList(raw.declaredPayoffIds, MAX_COMEDY_LINKS),
    declaredCallbackIds: cleanIdList(raw.declaredCallbackIds, MAX_COMEDY_LINKS),
    declaredPropIds: cleanIdList(raw.declaredPropIds, MAX_COMEDY_LINKS),
    declaredPhraseIds: cleanIdList(raw.declaredPhraseIds, MAX_COMEDY_LINKS),
    performerIds: cleanIdList(raw.performerIds, MAX_COMEDY_LINKS),
    targetIds: cleanIdList(raw.targetIds, MAX_COMEDY_LINKS),
    knowerIds: cleanIdList(raw.knowerIds, MAX_COMEDY_LINKS),
    unawareIds: cleanIdList(raw.unawareIds, MAX_COMEDY_LINKS),
    witnessIds: cleanIdList(raw.witnessIds, MAX_COMEDY_LINKS),
    linkedPresentBeatIds: cleanIdList(raw.linkedPresentBeatIds, MAX_COMEDY_LINKS),
    linkedCharacterIds: cleanIdList(raw.linkedCharacterIds, MAX_COMEDY_LINKS),
    linkedConflictIds: cleanIdList(raw.linkedConflictIds, MAX_COMEDY_LINKS),
    linkedMysteryIds: cleanIdList(raw.linkedMysteryIds, MAX_COMEDY_LINKS),
    linkedRevealIds: cleanIdList(raw.linkedRevealIds, MAX_COMEDY_LINKS),
    linkedClimaxIds: cleanIdList(raw.linkedClimaxIds, MAX_COMEDY_LINKS),
    linkedArcIds: cleanIdList(raw.linkedArcIds, MAX_COMEDY_LINKS),
    linkedForeshadowIds: cleanIdList(raw.linkedForeshadowIds, MAX_COMEDY_LINKS),
    linkedSettingIds: cleanIdList(raw.linkedSettingIds, MAX_COMEDY_LINKS),
    linkedEndingIds: cleanIdList(raw.linkedEndingIds, MAX_COMEDY_LINKS),
    archived: raw.archived === true,
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; junk dropped, later duplicate id wins (and
 *  takes the later position), capped at MAX_COMEDIES. */
export function sanitizeComedyDefinitions(raw: unknown): ComedyDefinition[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, ComedyDefinition>();
  for (const item of raw) {
    const definition = sanitizeComedyDefinition(item);
    if (!definition) continue;
    byId.delete(definition.id);
    byId.set(definition.id, definition);
  }
  return [...byId.values()].slice(0, MAX_COMEDIES);
}

export interface ComedyUpsertResult {
  ok: boolean;
  definitions: ComedyDefinition[];
}

/** Pure upsert: replaces any definition with the same id (moving
 *  it to the end), appends otherwise. Invalid input is a no-op
 *  with ok=false; the input list is never mutated. */
export function upsertComedyDefinition(
  definitions: readonly ComedyDefinition[],
  raw: unknown,
): ComedyUpsertResult {
  const definition = sanitizeComedyDefinition(raw);
  if (!definition) return { ok: false, definitions: [...definitions] };
  const rest = definitions.filter((d) => d.id !== definition.id);
  return { ok: true, definitions: [...rest, definition].slice(-MAX_COMEDIES) };
}

export function removeComedyDefinition(
  definitions: readonly ComedyDefinition[],
  id: string,
): ComedyDefinition[] {
  return definitions.filter((d) => d.id !== id);
}

export function comedyDefinitionById(
  definitions: readonly ComedyDefinition[],
  id: string,
): ComedyDefinition | null {
  return definitions.find((d) => d.id === id) ?? null;
}

/** Set a definition's declared status. A comic thread is not
 *  exclusive — many gags can run at once — so no other
 *  definition is touched. Unknown id / invalid status:
 *  ok=false, unchanged. */
export function setComedyStatus(
  definitions: readonly ComedyDefinition[],
  id: string,
  status: ComedyStatus,
): ComedyUpsertResult {
  if (!(COMEDY_STATUSES as readonly string[]).includes(status) ||
      !comedyDefinitionById(definitions, id)) {
    return { ok: false, definitions: [...definitions] };
  }
  return {
    ok: true,
    definitions: definitions.map((d) => (d.id === id ? { ...d, status } : d)),
  };
}

/** Which declared fields carry content. `links` counts any
 *  linked-* record list being present; setups, payoffs,
 *  callbacks, and who is in on it are their own fields, since
 *  the apparatus and the knowledge are the core of the record. */
export function comedyDeclaredFields(
  definition: ComedyDefinition,
): { declared: ComedyDeclaredField[]; missing: ComedyDeclaredField[] } {
  const present: Record<ComedyDeclaredField, boolean> = {
    kind: definition.kind !== "unspecified",
    status: definition.status !== "unspecified",
    scope: definition.scope !== "unspecified",
    premiseLabel: definition.premiseLabel.length > 0,
    setupLabel: definition.setupLabel.length > 0,
    payoffLabel: definition.payoffLabel.length > 0,
    ruleLabel: definition.ruleLabel.length > 0,
    refrainLabel: definition.refrainLabel.length > 0,
    escalationLabel: definition.escalationLabel.length > 0,
    targetLabel: definition.targetLabel.length > 0,
    intendedPayoff: definition.intendedPayoff.length > 0,
    payoffTimingLabel: definition.payoffTimingLabel.length > 0,
    intendedAudience: definition.intendedAudience !== "unspecified",
    stakes: definition.stakes.length > 0,
    whatChangesWhenPaid: definition.whatChangesWhenPaid.length > 0,
    targetPayoffPosition: definition.targetPayoffPosition !== null,
    notes: definition.notes.length > 0,
    setups: definition.declaredSetupIds.length > 0,
    payoffs: definition.declaredPayoffIds.length > 0,
    callbacks: definition.declaredCallbackIds.length > 0,
    props: definition.declaredPropIds.length > 0,
    phrases: definition.declaredPhraseIds.length > 0,
    performers: definition.performerIds.length > 0,
    targets: definition.targetIds.length > 0,
    knowers: definition.knowerIds.length > 0,
    unaware: definition.unawareIds.length > 0,
    witnesses: definition.witnessIds.length > 0,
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
  const declared: ComedyDeclaredField[] = [];
  const missing: ComedyDeclaredField[] = [];
  for (const field of COMEDY_DECLARED_FIELDS) {
    (present[field] ? declared : missing).push(field);
  }
  return { declared, missing };
}

/** Case-insensitive substring search over name, scope label,
 *  premise, setup, payoff, rule, and refrain. Empty query
 *  returns every definition. */
export function searchComedyDefinitions(
  definitions: readonly ComedyDefinition[],
  query: string,
): ComedyDefinition[] {
  const needle = comedyNameKey(query);
  if (!needle) return [...definitions];
  return definitions.filter((d) =>
    [d.name, d.scopeLabel, d.premiseLabel, d.setupLabel,
      d.payoffLabel, d.ruleLabel, d.refrainLabel]
      .some((field) => field.toLowerCase().includes(needle)));
}

/* ------------------------------------------------------------------ */
/* Sections (caller-ordered draft order)                               */
/* ------------------------------------------------------------------ */

export interface ComedySectionRef {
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

export function sanitizeComedySection(raw: unknown): ComedySectionRef | null {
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

export interface SanitizedComedySections {
  sections: ComedySectionRef[];
  /** Ids seen more than once; the first occurrence wins, since
   *  section order is positional and a later duplicate would move
   *  every beat after it. */
  duplicateIds: string[];
  /** Entries dropped as unusable. */
  dropped: number;
}

export function sanitizeComedySections(raw: unknown): SanitizedComedySections {
  if (!Array.isArray(raw)) return { sections: [], duplicateIds: [], dropped: 0 };
  const seen = new Set<string>();
  const sections: ComedySectionRef[] = [];
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeComedySection(item);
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
export function comedySectionsFromSections(
  raw: readonly unknown[],
): ComedySectionRef[] {
  return sanitizeComedySections(raw).sections;
}

export const COMEDY_SEGMENTS = ["opening", "middle", "closing"] as const;
export type ComedySegmentId = (typeof COMEDY_SEGMENTS)[number];

/** Which third of the document (by section count) an index
 *  falls in. */
export function comedySegmentOf(index: number, sectionCount: number): ComedySegmentId {
  if (sectionCount <= 0 || index < 0) return "opening";
  const third = sectionCount / 3;
  if (index < third) return "opening";
  if (index < third * 2) return "middle";
  return "closing";
}

/* ------------------------------------------------------------------ */
/* Beats (writer-tagged comedy in a section)                           */
/* ------------------------------------------------------------------ */

export interface ComedyBeat {
  comedyId: string;
  sectionId: string;
  role: ComedyBeatRole;
  /** How visible the material is here, writer-judged. */
  visibility: ComedyVisibility;
  /** Whom this beat's material reaches, writer-judged. */
  audience: ComedyAudience;
  /** Whether this beat is filed as recognized, writer-judged. */
  recognition: ComedyRecognition;
  weight: ComedyWeight;
  /** Opaque ids of declared (or undeclared) setups this beat touches. */
  setupIds: string[];
  /** Opaque ids of payoffs this beat touches. */
  payoffIds: string[];
  /** Opaque ids of callbacks this beat touches. */
  callbackIds: string[];
  /** Opaque ids of props this beat touches. */
  propIds: string[];
  /** Opaque ids of phrases/refrains this beat touches. */
  phraseIds: string[];
  /** Opaque ids of setups resolved at this beat, whatever its
   *  role — a reaction can clear a misunderstanding without
   *  being filed as a payoff. Resolved is the writer's word. */
  resolvedSetupIds: string[];
  /** Opaque ids of payoffs paid at this beat, whatever its role. */
  paidPayoffIds: string[];
  /** Opaque ids of people present at this beat. Empty when
   *  nobody on the page is tagged — a plant left for no one yet
   *  is a structure, not a gap. */
  presentIds: string[];
  /** Opaque ids of people performing the comedy at this beat. */
  performerIds: string[];
  /** Opaque ids of people who are the target at this beat,
   *  whether or not they are present in the section. */
  targetIds: string[];
  /** Opaque ids of people who get it, or learn the truth, at
   *  this beat, as the writer tags them. */
  learnerIds: string[];
  /** Opaque ids of people still not in on it after this beat,
   *  as the writer tags them. */
  stillUnawareIds: string[];
  /** Opaque ids of setups still open (unpaid, uncleared) in
   *  this section, as the writer tags them. On a payoff beat
   *  these are the setups open AT the payoff; on aftermath
   *  beats, the ones carried past it. */
  openSetupIds: string[];
  /** Opaque ids of present-tense beats this beat touches. */
  presentBeatIds: string[];
  /** Writer's note on what this beat holds. */
  note: string;
  /** Optional snippet the writer pasted as evidence of the beat.
   *  Stored as given (whitespace-collapsed); never scanned. */
  evidence: string;
  updatedAt: number;
}

export function sanitizeComedyBeat(raw: unknown): ComedyBeat | null {
  if (!isRecord(raw)) return null;
  const comedyId = cleanId(raw.comedyId);
  const sectionId = cleanId(raw.sectionId);
  if (!comedyId || !sectionId) return null;
  return {
    comedyId,
    sectionId,
    role: pickVocab(raw.role, COMEDY_BEAT_ROLES, "unspecified"),
    visibility: pickVocab(raw.visibility, COMEDY_VISIBILITIES, "unspecified"),
    audience: pickVocab(raw.audience, COMEDY_AUDIENCES, "unspecified"),
    recognition: pickVocab(raw.recognition, COMEDY_RECOGNITIONS, "unspecified"),
    weight: clampComedyWeight(raw.weight) ?? 2,
    setupIds: cleanIdList(raw.setupIds, MAX_COMEDY_LINKS),
    payoffIds: cleanIdList(raw.payoffIds, MAX_COMEDY_LINKS),
    callbackIds: cleanIdList(raw.callbackIds, MAX_COMEDY_LINKS),
    propIds: cleanIdList(raw.propIds, MAX_COMEDY_LINKS),
    phraseIds: cleanIdList(raw.phraseIds, MAX_COMEDY_LINKS),
    resolvedSetupIds: cleanIdList(raw.resolvedSetupIds, MAX_COMEDY_LINKS),
    paidPayoffIds: cleanIdList(raw.paidPayoffIds, MAX_COMEDY_LINKS),
    presentIds: cleanIdList(raw.presentIds, MAX_COMEDY_LINKS),
    performerIds: cleanIdList(raw.performerIds, MAX_COMEDY_LINKS),
    targetIds: cleanIdList(raw.targetIds, MAX_COMEDY_LINKS),
    learnerIds: cleanIdList(raw.learnerIds, MAX_COMEDY_LINKS),
    stillUnawareIds: cleanIdList(raw.stillUnawareIds, MAX_COMEDY_LINKS),
    openSetupIds: cleanIdList(raw.openSetupIds, MAX_COMEDY_LINKS),
    presentBeatIds: cleanIdList(raw.presentBeatIds, MAX_COMEDY_LINKS),
    note: cleanText(raw.note, 1000),
    evidence: cleanText(raw.evidence, 1000),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const comedyBeatKey = (
  comedyId: string, sectionId: string, role: ComedyBeatRole,
): string => `${comedyId}\n${sectionId}\n${role}`;

/** Sanitize a list; junk dropped, later duplicate key wins. */
export function sanitizeComedyBeats(raw: unknown): ComedyBeat[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, ComedyBeat>();
  for (const item of raw) {
    const beat = sanitizeComedyBeat(item);
    if (!beat) continue;
    const key = comedyBeatKey(beat.comedyId, beat.sectionId, beat.role);
    byKey.delete(key);
    byKey.set(key, beat);
  }
  return [...byKey.values()];
}

export interface ComedyBeatUpsertResult {
  ok: boolean;
  beats: ComedyBeat[];
}

export function upsertComedyBeat(
  beats: readonly ComedyBeat[],
  raw: unknown,
): ComedyBeatUpsertResult {
  const beat = sanitizeComedyBeat(raw);
  if (!beat) return { ok: false, beats: [...beats] };
  const key = comedyBeatKey(beat.comedyId, beat.sectionId, beat.role);
  const rest = beats.filter(
    (b) => comedyBeatKey(b.comedyId, b.sectionId, b.role) !== key);
  return { ok: true, beats: [...rest, beat] };
}

export function removeComedyBeat(
  beats: readonly ComedyBeat[],
  comedyId: string,
  sectionId: string,
  role: ComedyBeatRole,
): ComedyBeat[] {
  const key = comedyBeatKey(comedyId, sectionId, role);
  return beats.filter(
    (b) => comedyBeatKey(b.comedyId, b.sectionId, b.role) !== key);
}

export function comedyBeatFor(
  beats: readonly ComedyBeat[],
  comedyId: string,
  sectionId: string,
  role: ComedyBeatRole,
): ComedyBeat | null {
  return beats.find((b) => b.comedyId === comedyId &&
    b.sectionId === sectionId && b.role === role) ?? null;
}

export function comedyBeatsForComedy(
  beats: readonly ComedyBeat[],
  comedyId: string,
): ComedyBeat[] {
  return beats.filter((b) => b.comedyId === comedyId);
}

export function comedyBeatsForSection(
  beats: readonly ComedyBeat[],
  sectionId: string,
): ComedyBeat[] {
  return beats.filter((b) => b.sectionId === sectionId);
}

export interface PrunedComedyBeats {
  beats: ComedyBeat[];
  /** Beats dropped because their record or section is unknown. */
  dropped: ComedyBeat[];
}

/** Drop beats pointing at unknown records/sections, reporting
 *  what was dropped rather than silently losing it. */
export function pruneComedyBeats(
  beats: readonly ComedyBeat[],
  definitions: readonly ComedyDefinition[],
  sections: readonly ComedySectionRef[],
): PrunedComedyBeats {
  const comedyIds = new Set(definitions.map((d) => d.id));
  const sectionIds = new Set(sections.map((s) => s.id));
  const kept: ComedyBeat[] = [];
  const dropped: ComedyBeat[] = [];
  for (const beat of beats) {
    if (comedyIds.has(beat.comedyId) && sectionIds.has(beat.sectionId)) {
      kept.push(beat);
    } else {
      dropped.push(beat);
    }
  }
  return { beats: kept, dropped };
}

/* ------------------------------------------------------------------ */
/* Derived state, payoff shape, balance, spacing, visibility           */
/* ------------------------------------------------------------------ */

/** State derived from beats alone, by which role groups are
 *  present. The writer's declared status is reported beside it,
 *  never overwritten. "Paid off" records that a payoff beat
 *  exists — not that the joke landed, or that landing it was
 *  the aim. */
export type ComedyDerivedState =
  | "unplaced"
  | "setup-only"
  | "building"
  | "development-without-setup"
  | "payoff-without-setup"
  | "paid-off"
  | "paid-off-with-aftermath"
  | "echo-only";

export const COMEDY_DERIVED_STATES: readonly ComedyDerivedState[] = [
  "unplaced", "setup-only", "building", "development-without-setup",
  "payoff-without-setup", "paid-off", "paid-off-with-aftermath",
  "echo-only",
];

export const COMEDY_DERIVED_STATE_DEFS:
  readonly ComedyVocabDef<ComedyDerivedState>[] = [
  { id: "unplaced", name: "Unplaced", description: "Declared, with no beats in the draft yet." },
  { id: "setup-only", name: "Setup only", description: "Setups, plants, or misunderstandings, with no development or payoff tagged yet." },
  { id: "building", name: "Building", description: "Setup and development both present, payoff still ahead or held off." },
  { id: "development-without-setup", name: "Development without setup", description: "Escalation, repetition, or reversal with no setup tagged before it in this document." },
  { id: "payoff-without-setup", name: "Payoff without setup", description: "A punchline, payoff, or callback with no setup tagged in this document; the setup may predate it." },
  { id: "paid-off", name: "Paid off", description: "A payoff beat exists, with no beat of this record after it." },
  { id: "paid-off-with-aftermath", name: "Paid off with aftermath", description: "A payoff beat exists and the record continues past it: tags, reactions, callbacks, echoes." },
  { id: "echo-only", name: "Echo only", description: "Only aftermath or unspecified beats: the thread is present as residue, with no setup, development, or payoff tagged." },
];

export function comedyDerivedStateById(
  id: string,
): ComedyVocabDef<ComedyDerivedState> | null {
  return COMEDY_DERIVED_STATE_DEFS.find((d) => d.id === id) ?? null;
}

export interface ComedyStateInput {
  hasSetup: boolean;
  hasDevelopment: boolean;
  hasPayoff: boolean;
  /** Any beat in a section after the first payoff's section. */
  hasBeatAfterPayoff: boolean;
  beatCount: number;
}

export function deriveComedyState(input: ComedyStateInput): ComedyDerivedState {
  if (input.beatCount === 0) return "unplaced";
  if (input.hasPayoff) {
    if (!input.hasSetup && !input.hasDevelopment) {
      return "payoff-without-setup";
    }
    return input.hasBeatAfterPayoff
      ? "paid-off-with-aftermath" : "paid-off";
  }
  if (input.hasSetup && input.hasDevelopment) return "building";
  if (input.hasSetup) return "setup-only";
  if (input.hasDevelopment) return "development-without-setup";
  return "echo-only";
}

/** Where the first payoff sits, by document third. A payoff in
 *  the opening third and one in the final section are different
 *  shapes; neither is the correct one. */
export type ComedyPayoffShape =
  | "no-payoff" | "unplaced" | "opening" | "middle" | "closing"
  | "terminal";

export const COMEDY_PAYOFF_SHAPES: readonly ComedyPayoffShape[] = [
  "no-payoff", "unplaced", "opening", "middle", "closing", "terminal",
];

export const COMEDY_PAYOFF_SHAPE_DEFS:
  readonly ComedyVocabDef<ComedyPayoffShape>[] = [
  { id: "no-payoff", name: "No payoff", description: "Beats exist and none is filed as punchline, payoff, or callback; the setup is left standing on the page." },
  { id: "unplaced", name: "Unplaced", description: "No beats, so no payoff placement to describe." },
  { id: "opening", name: "Opening", description: "The first payoff falls in the opening third; the document lives with it for most of its length." },
  { id: "middle", name: "Middle", description: "The first payoff falls in the middle third." },
  { id: "closing", name: "Closing", description: "The first payoff falls in the closing third, before the final section." },
  { id: "terminal", name: "Terminal", description: "The first payoff falls in the final section; the payoff is the document's last word on the thread." },
];

export function comedyPayoffShapeById(
  id: string,
): ComedyVocabDef<ComedyPayoffShape> | null {
  return COMEDY_PAYOFF_SHAPE_DEFS.find((d) => d.id === id) ?? null;
}

export interface ComedyPayoffShapeInput {
  sectionCount: number;
  beatCount: number;
  payoffIndex: number | null;
}

export function classifyComedyPayoffShape(
  input: ComedyPayoffShapeInput,
): ComedyPayoffShape {
  if (input.beatCount === 0) return "unplaced";
  if (input.payoffIndex === null) return "no-payoff";
  if (input.sectionCount > 0 &&
      input.payoffIndex === input.sectionCount - 1) {
    return "terminal";
  }
  return comedySegmentOf(input.payoffIndex, input.sectionCount);
}

/** Which side of the thread carries the most beats, as tagged.
 *  A balance description, never a verdict: a setup-led record
 *  and a payoff-led one are different instruments, and reaction
 *  can be the subject rather than the pause between jokes. */
export type ComedyBalance =
  | "unplaced" | "setup-only" | "setup-led" | "development-led"
  | "payoff-led" | "aftermath-led" | "evenly-mixed";

export const COMEDY_BALANCES: readonly ComedyBalance[] = [
  "unplaced", "setup-only", "setup-led", "development-led",
  "payoff-led", "aftermath-led", "evenly-mixed",
];

export const COMEDY_BALANCE_DEFS: readonly ComedyVocabDef<ComedyBalance>[] = [
  { id: "unplaced", name: "Unplaced", description: "No beats, so no balance to describe." },
  { id: "setup-only", name: "Setup only", description: "Setup beats with no development, payoff, or aftermath tagged beyond them." },
  { id: "setup-led", name: "Setup-led", description: "Setup beats outnumber development, payoff, and aftermath beats together, as tagged." },
  { id: "development-led", name: "Development-led", description: "Development beats outnumber setup, payoff, and aftermath beats together, as tagged." },
  { id: "payoff-led", name: "Payoff-led", description: "Payoff beats outnumber setup, development, and aftermath beats together, as tagged." },
  { id: "aftermath-led", name: "Aftermath-led", description: "Tag, reaction, aftermath, and echo beats outnumber the rest together, as tagged." },
  { id: "evenly-mixed", name: "Evenly mixed", description: "No side outnumbers the others together; the thread is worked from several directions." },
];

export function comedyBalanceById(id: string): ComedyVocabDef<ComedyBalance> | null {
  return COMEDY_BALANCE_DEFS.find((d) => d.id === id) ?? null;
}

export interface ComedyBalanceInput {
  beatCount: number;
  setupCount: number;
  developmentCount: number;
  payoffCount: number;
  aftermathCount: number;
}

export function classifyComedyBalance(input: ComedyBalanceInput): ComedyBalance {
  if (input.beatCount === 0) return "unplaced";
  const { setupCount: s, developmentCount: d,
    payoffCount: p, aftermathCount: a } = input;
  if (d + p + a === 0) return "setup-only";
  if (s > d + p + a) return "setup-led";
  if (d > s + p + a) return "development-led";
  if (p > s + d + a) return "payoff-led";
  if (a > s + d + p) return "aftermath-led";
  return "evenly-mixed";
}

/** How a record's marked sections are spaced across the
 *  document. Thresholds over the mean distance between marked
 *  sections: at or under 1.5 sections apart is clustered, at or
 *  over 4 is sparse. Spacing is a rhythm description — clustered
 *  comedy and sparse comedy keep different time, neither wrong. */
export type ComedySpacingClass =
  | "unplaced" | "single-beat" | "clustered" | "even" | "sparse";

export const COMEDY_SPACING_CLASSES: readonly ComedySpacingClass[] = [
  "unplaced", "single-beat", "clustered", "even", "sparse",
];

export const COMEDY_SPACING_CLASS_DEFS:
  readonly ComedyVocabDef<ComedySpacingClass>[] = [
  { id: "unplaced", name: "Unplaced", description: "No marked sections, so no spacing to describe." },
  { id: "single-beat", name: "Single beat", description: "One marked section; the thread appears once, which can be the whole design." },
  { id: "clustered", name: "Clustered", description: "Marked sections sit close together on average (mean distance at or under 1.5 sections)." },
  { id: "even", name: "Even", description: "Marked sections recur at a middle distance on average (mean distance between 1.5 and 4 sections)." },
  { id: "sparse", name: "Sparse", description: "Marked sections sit far apart on average (mean distance at or over 4 sections); long silences between appearances." },
];

export function comedySpacingClassById(
  id: string,
): ComedyVocabDef<ComedySpacingClass> | null {
  return COMEDY_SPACING_CLASS_DEFS.find((d) => d.id === id) ?? null;
}

export interface ComedySpacingInput {
  /** Distinct marked section indices, ascending. */
  markedIndices: readonly number[];
}

export function classifyComedySpacing(
  input: ComedySpacingInput,
): ComedySpacingClass {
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

export type ComedyVisibilityClass =
  | "unplaced" | "shown-led" | "hinted-led" | "withheld-led"
  | "mixed-visibility";

export const COMEDY_VISIBILITY_CLASSES: readonly ComedyVisibilityClass[] = [
  "unplaced", "shown-led", "hinted-led", "withheld-led",
  "mixed-visibility",
];

export const COMEDY_VISIBILITY_CLASS_DEFS:
  readonly ComedyVocabDef<ComedyVisibilityClass>[] = [
  { id: "unplaced", name: "Unplaced", description: "No beats, so no visibility balance to describe." },
  { id: "shown-led", name: "Shown-led", description: "Shown beats outnumber hinted-like and withheld-like beats together." },
  { id: "hinted-led", name: "Hinted-led", description: "Hinted or ambiguous beats outnumber shown and withheld-like beats together." },
  { id: "withheld-led", name: "Withheld-led", description: "Withheld or misread beats outnumber shown and hinted-like beats together." },
  { id: "mixed-visibility", name: "Mixed visibility", description: "No visibility side leads; the thread is given and held in comparable measure." },
];

export function comedyVisibilityClassById(
  id: string,
): ComedyVocabDef<ComedyVisibilityClass> | null {
  return COMEDY_VISIBILITY_CLASS_DEFS.find((d) => d.id === id) ?? null;
}

export interface ComedyVisibilityClassInput {
  beatCount: number;
  shownCount: number;
  /** Hinted + ambiguous beats. */
  hintedCount: number;
  /** Withheld + misread beats. */
  withheldCount: number;
}

export function classifyComedyVisibility(
  input: ComedyVisibilityClassInput,
): ComedyVisibilityClass {
  if (input.beatCount === 0) return "unplaced";
  const { shownCount: s, hintedCount: h, withheldCount: w } = input;
  if (s + h + w === 0) return "mixed-visibility";
  if (s > h + w) return "shown-led";
  if (h > s + w) return "hinted-led";
  if (w > s + h) return "withheld-led";
  return "mixed-visibility";
}

/** How the document lives past the first payoff, in this
 *  record's own beats. Thresholds over the tail after the
 *  payoff: no later beat is unabsorbed, a tail of one section
 *  is immediate, a tail over two sections covering at least
 *  half the marked span is a long tail. A terminal payoff is
 *  unabsorbed by construction — the payoff as the last word is
 *  a shape, not a shortfall. */
export type ComedyAftermath =
  | "no-payoff" | "unplaced" | "unabsorbed" | "immediate"
  | "gradual" | "long-tail";

export const COMEDY_AFTERMATHS: readonly ComedyAftermath[] = [
  "no-payoff", "unplaced", "unabsorbed", "immediate",
  "gradual", "long-tail",
];

export const COMEDY_AFTERMATH_DEFS: readonly ComedyVocabDef<ComedyAftermath>[] = [
  { id: "no-payoff", name: "No payoff", description: "No payoff beat, so no aftermath to describe." },
  { id: "unplaced", name: "Unplaced", description: "No beats at all." },
  { id: "unabsorbed", name: "Unabsorbed", description: "A payoff with no beat of this record after it; the setup is spent and the document moves on." },
  { id: "immediate", name: "Immediate", description: "The record's beats run one section past the payoff and then stop." },
  { id: "gradual", name: "Gradual", description: "Beats continue past the payoff without dominating the record's span." },
  { id: "long-tail", name: "Long tail", description: "Most of the record's marked span sits after the payoff: living with the joke is the subject." },
];

export function comedyAftermathById(id: string): ComedyVocabDef<ComedyAftermath> | null {
  return COMEDY_AFTERMATH_DEFS.find((d) => d.id === id) ?? null;
}

export interface ComedyAftermathInput {
  beatCount: number;
  payoffIndex: number | null;
  lastBeatIndex: number | null;
  firstBeatIndex: number | null;
}

export function classifyComedyAftermath(
  input: ComedyAftermathInput,
): ComedyAftermath {
  if (input.beatCount === 0) return "unplaced";
  if (input.payoffIndex === null || input.lastBeatIndex === null) {
    return "no-payoff";
  }
  const tail = input.lastBeatIndex - input.payoffIndex;
  if (tail <= 0) return "unabsorbed";
  if (tail === 1) return "immediate";
  const span = input.firstBeatIndex === null
    ? tail : input.lastBeatIndex - input.firstBeatIndex;
  if (tail > 2 && span > 0 && tail / span >= 0.5) return "long-tail";
  return "gradual";
}

export interface ComedyMixEntry<T extends string> {
  id: T;
  count: number;
  share: number;
}

const mixOf = <T extends string>(
  values: readonly T[], vocab: readonly T[],
): ComedyMixEntry<T>[] => {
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
 *  (setup before plant before … before echo). */
const ROLE_RANK = new Map<ComedyBeatRole, number>(
  COMEDY_BEAT_ROLES.map((role, i) => [role, i]));

export interface ComedyPlacedBeat extends ComedyBeat {
  sectionIndex: number;
  segment: ComedySegmentId;
}

export interface ComedyEntityProfile {
  entityId: string;
  /** Declared on the definition, placed in beats, or both. */
  declared: boolean;
  placed: boolean;
  beatCount: number;
  firstTaggedIndex: number | null;
  lastTaggedIndex: number | null;
  /** Times tagged as resolved (setups) or paid (payoffs);
   *  0 for callbacks, props, and phrases. */
  resolutionCount: number;
  /** First section where it was resolved/paid, when any. */
  resolutionIndex: number | null;
  taggedBeforePayoff: boolean;
  taggedAtPayoff: boolean;
  taggedAfterPayoff: boolean;
}

export interface ComedyOpenSetupProfile {
  setupId: string;
  declared: boolean;
  firstOpenIndex: number | null;
  lastOpenIndex: number | null;
  beatCount: number;
  openAtPayoff: boolean;
  openAfterPayoff: boolean;
}

export interface ComedyKnowledgeProfile {
  personId: string;
  declaredPerformer: boolean;
  declaredTarget: boolean;
  declaredKnower: boolean;
  declaredUnaware: boolean;
  declaredWitness: boolean;
  presentCount: number;
  performerCount: number;
  targetCount: number;
  learnCount: number;
  firstLearnIndex: number | null;
  stillUnawareCount: number;
  lastStillUnawareIndex: number | null;
  presentAtSetup: boolean;
  presentAtPayoff: boolean;
  performerAtPayoff: boolean;
  targetAtPayoff: boolean;
}

export interface ComedyReturn {
  sectionIndex: number;
  sectionId: string;
  absentSections: number;
}

export interface ComedyRun {
  startIndex: number;
  endIndex: number;
  length: number;
}

export interface ComedyVisibilityTransition {
  sectionIndex: number;
  sectionId: string;
  from: ComedyVisibility;
  to: ComedyVisibility;
}

export interface ComedySegmentProfile {
  segment: ComedySegmentId;
  sectionCount: number;
  beatCount: number;
  markedSectionCount: number;
  setupCount: number;
  developmentCount: number;
  payoffCount: number;
  aftermathCount: number;
}

export interface ComedyTrack {
  comedyId: string;
  name: string;
  kind: ComedyKind;
  declaredStatus: ComedyStatus;
  scope: ComedyScope;
  scopeLabel: string;
  intendedAudience: ComedyAudience;
  archived: boolean;
  declaredFields: ComedyDeclaredField[];
  missingFields: ComedyDeclaredField[];
  state: ComedyDerivedState;
  payoffShape: ComedyPayoffShape;
  balance: ComedyBalance;
  spacingClass: ComedySpacingClass;
  visibilityClass: ComedyVisibilityClass;
  aftermath: ComedyAftermath;
  /** True when declared status and derived state tell different
   *  stories (paid-off but no payoff in the beats; planned or
   *  deliberately-unpaid but already paid in the beats).
   *  Described for the writer to settle; neither record is
   *  corrected here. */
  statusMismatch: boolean;
  dormant: boolean;
  beats: ComedyPlacedBeat[];
  beatCount: number;
  /** Distinct sections carrying at least one beat. */
  sectionCount: number;
  /** Distinct marked sections / document sections. */
  coverage: number;
  roleMix: ComedyMixEntry<ComedyBeatRole>[];
  visibilityMix: ComedyMixEntry<ComedyVisibility>[];
  audienceMix: ComedyMixEntry<ComedyAudience>[];
  recognitionMix: ComedyMixEntry<ComedyRecognition>[];
  setupCount: number;
  developmentCount: number;
  payoffCount: number;
  punchlineCount: number;
  callbackCount: number;
  aftermathCount: number;
  knowledgeCount: number;
  misunderstandingCount: number;
  repetitionCount: number;
  variationCount: number;
  reversalCount: number;
  reactionCount: number;
  recognizedCount: number;
  unrecognizedCount: number;
  misrecognizedCount: number;
  shownVisibilityCount: number;
  hintedVisibilityCount: number;
  withheldVisibilityCount: number;
  misreadVisibilityCount: number;
  finalBeatRole: ComedyBeatRole | null;
  payoffVisibility: ComedyVisibility | null;
  payoffAudience: ComedyAudience | null;
  payoffRecognition: ComedyRecognition | null;
  payoffWeight: ComedyWeight | null;
  markedIndices: number[];
  firstBeatIndex: number | null;
  lastBeatIndex: number | null;
  firstSetupIndex: number | null;
  firstDevelopmentIndex: number | null;
  firstPayoffIndex: number | null;
  firstCallbackIndex: number | null;
  firstPayoffPosition: number | null;
  targetPayoffPosition: number | null;
  /** Placed position minus declared target; null unless both. */
  placementDelta: number | null;
  setupToPayoffSections: number | null;
  setupToPayoffShare: number | null;
  setupToPayoffWords: number | null;
  misunderstandingToPayoffSections: number | null;
  escalationToPayoffSections: number | null;
  payoffToCallbackSections: number | null;
  repetitionGaps: number[];
  meanRepetitionGap: number | null;
  aftermathTailSections: number | null;
  beatsBeforePayoff: number;
  beatsAfterPayoff: number;
  developmentBeforePayoffCount: number;
  setupBeforePayoffCount: number;
  declaredSetupIds: string[];
  placedSetupIds: string[];
  unplacedDeclaredSetupIds: string[];
  undeclaredPlacedSetupIds: string[];
  setupPlacementShare: number | null;
  setups: ComedyEntityProfile[];
  resolvedSetupIds: string[];
  unresolvedSetupIds: string[];
  declaredPayoffIds: string[];
  placedPayoffIds: string[];
  unplacedDeclaredPayoffIds: string[];
  undeclaredPlacedPayoffIds: string[];
  payoffPlacementShare: number | null;
  payoffs: ComedyEntityProfile[];
  paidPayoffIds: string[];
  unpaidPayoffIds: string[];
  declaredCallbackIds: string[];
  placedCallbackIds: string[];
  unplacedDeclaredCallbackIds: string[];
  undeclaredPlacedCallbackIds: string[];
  callbacks: ComedyEntityProfile[];
  declaredPropIds: string[];
  placedPropIds: string[];
  unplacedDeclaredPropIds: string[];
  undeclaredPlacedPropIds: string[];
  props: ComedyEntityProfile[];
  declaredPhraseIds: string[];
  placedPhraseIds: string[];
  unplacedDeclaredPhraseIds: string[];
  undeclaredPlacedPhraseIds: string[];
  phrases: ComedyEntityProfile[];
  openSetups: ComedyOpenSetupProfile[];
  setupsOpenAtPayoff: string[];
  setupsOpenAfterPayoff: string[];
  firstReaderHintIndex: number | null;
  firstReaderShownIndex: number | null;
  firstCastHintIndex: number | null;
  firstCastShownIndex: number | null;
  /** Cast shown index minus reader shown index; positive means
   *  the reader was shown the material first. */
  readerCastKnowledgeGap: number | null;
  readerShownBeatCount: number;
  castShownBeatCount: number;
  readerHintBeatCount: number;
  castHintBeatCount: number;
  intendedAudienceReached: boolean | null;
  knowledge: ComedyKnowledgeProfile[];
  learnerIds: string[];
  neverLearnedIds: string[];
  knowerAlsoUnawareIds: string[];
  witnessNotKnowerIds: string[];
  performerAlsoTargetIds: string[];
  declaredPresentBeatIds: string[];
  beatPresentBeatIds: string[];
  presentBeatIds: string[];
  unlinkedPresentLinkBeatCount: number;
  gaps: number[];
  meanGap: number | null;
  maxGap: number | null;
  longestAbsence: number | null;
  returns: ComedyReturn[];
  runs: ComedyRun[];
  longestRun: number;
  leadingSilence: number | null;
  trailingSilence: number | null;
  segmentProfiles: ComedySegmentProfile[];
  segmentShares: Record<ComedySegmentId, number>;
  weightTotal: number;
  meanWeight: number | null;
  weightDirection: "rising" | "falling" | "flat" | null;
  visibilityTransitions: ComedyVisibilityTransition[];
  notes: ComedyDepthNote[];
}

export interface ComedySpacingEntry {
  comedyId: string;
  sectionIndex: number;
  sectionId: string;
}

export interface ComedySpacingStats {
  count: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
}

export interface ComedyClusteredPair {
  aId: string;
  bId: string;
  distance: number;
}

export interface ComedySpacing {
  entries: ComedySpacingEntry[];
  gaps: number[];
  stats: ComedySpacingStats;
  clusteredPairs: ComedyClusteredPair[];
}

export interface ComedySectionProfile {
  sectionId: string;
  sectionIndex: number;
  segment: ComedySegmentId;
  beatCount: number;
  comedyIds: string[];
  setupCount: number;
  developmentCount: number;
  payoffCount: number;
  aftermathCount: number;
  shownCount: number;
  hintedCount: number;
  withheldCount: number;
}

export type ComedyCooccurrenceRelation =
  | "same-section" | "adjacent-sections" | "shared-present-beat"
  | "shared-person";

export interface ComedyCooccurrence {
  aId: string;
  bId: string;
  relation: ComedyCooccurrenceRelation;
  count: number;
  sharedIds: string[];
}

export interface ComedyConcentration {
  entropy: number;
  effectiveCount: number;
  topShare: number;
  topComedyId: string | null;
}

export function comedyConcentration(
  entries: readonly { comedyId: string; beatCount: number }[],
): ComedyConcentration {
  const total = entries.reduce((sum, e) => sum + e.beatCount, 0);
  if (total === 0) {
    return { entropy: 0, effectiveCount: 0, topShare: 0, topComedyId: null };
  }
  let entropy = 0;
  let top = entries[0] as { comedyId: string; beatCount: number };
  for (const entry of entries) {
    if (entry.beatCount > top.beatCount) top = entry;
    if (entry.beatCount > 0) {
      const p = entry.beatCount / total;
      entropy -= p * Math.log(p);
    }
  }
  return {
    entropy: round4(entropy),
    effectiveCount: round4(Math.exp(entropy)),
    topShare: share(top.beatCount, total),
    topComedyId: top.beatCount > 0 ? top.comedyId : null,
  };
}

export interface ComedyAnalysis {
  sectionCount: number;
  comedyCount: number;
  activeComedyCount: number;
  archivedComedyCount: number;
  beatCount: number;
  markedSectionCount: number;
  coverage: number;
  tracks: ComedyTrack[];
  kindMix: ComedyMixEntry<ComedyKind>[];
  statusMix: ComedyMixEntry<ComedyStatus>[];
  scopeMix: ComedyMixEntry<ComedyScope>[];
  stateMix: ComedyMixEntry<ComedyDerivedState>[];
  payoffShapeMix: ComedyMixEntry<ComedyPayoffShape>[];
  balanceMix: ComedyMixEntry<ComedyBalance>[];
  spacingMix: ComedyMixEntry<ComedySpacingClass>[];
  visibilityMix: ComedyMixEntry<ComedyVisibilityClass>[];
  aftermathMix: ComedyMixEntry<ComedyAftermath>[];
  roleMix: ComedyMixEntry<ComedyBeatRole>[];
  beatVisibilityMix: ComedyMixEntry<ComedyVisibility>[];
  beatAudienceMix: ComedyMixEntry<ComedyAudience>[];
  beatRecognitionMix: ComedyMixEntry<ComedyRecognition>[];
  /** Spacing of first setup / first payoff / first callback
   *  beats across records. */
  setupSpacing: ComedySpacing;
  payoffSpacing: ComedySpacing;
  callbackSpacing: ComedySpacing;
  segmentProfiles: ComedySegmentProfile[];
  segmentShares: Record<ComedySegmentId, number>;
  sectionProfiles: ComedySectionProfile[];
  cooccurrence: ComedyCooccurrence[];
  concentration: ComedyConcentration;
  unplacedIds: string[];
  dormantIds: string[];
  droppedBeatCount: number;
  notes: ComedyDepthNote[];
}

export interface AnalyzeComedyOptions {
  returnAbsentSections?: number;
  dormantSections?: number;
  payoffClusterSections?: number;
}

const cleanOption = (raw: number | undefined, fallback: number): number =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= 0
    ? Math.trunc(raw) : fallback;

const inRoles = (role: ComedyBeatRole, roles: readonly ComedyBeatRole[]): boolean =>
  roles.includes(role);

const sortedIds = (ids: Iterable<string>): string[] => [...new Set(ids)].sort();

const firstIndexOf = (
  beats: readonly ComedyPlacedBeat[],
  pred: (b: ComedyPlacedBeat) => boolean,
): number | null => {
  const found = beats.find(pred);
  return found ? found.sectionIndex : null;
};

const spanBetween = (from: number | null, to: number | null): number | null =>
  from !== null && to !== null ? to - from : null;

/* ------------------------------------------------------------------ */
/* Analysis                                                            */
/* ------------------------------------------------------------------ */

interface EntitySpec {
  declared: string[];
  touched: (b: ComedyPlacedBeat) => string[];
  resolved: (b: ComedyPlacedBeat) => string[];
}

const entityProfiles = (
  spec: EntitySpec,
  placed: readonly ComedyPlacedBeat[],
  firstPayoffIndex: number | null,
): {
  profiles: ComedyEntityProfile[];
  placedIds: string[];
  unplacedDeclared: string[];
  undeclaredPlaced: string[];
  resolvedIds: string[];
} => {
  const declaredSet = new Set(spec.declared);
  const placedSet = new Set<string>();
  const resolvedSet = new Set<string>();
  for (const beat of placed) {
    for (const id of spec.touched(beat)) placedSet.add(id);
    for (const id of spec.resolved(beat)) {
      placedSet.add(id);
      resolvedSet.add(id);
    }
  }
  const allIds = sortedIds([...declaredSet, ...placedSet]);
  const profiles = allIds.map((entityId) => {
    const touching = placed.filter((b) =>
      spec.touched(b).includes(entityId) ||
      spec.resolved(b).includes(entityId));
    const resolving = placed.filter((b) =>
      spec.resolved(b).includes(entityId));
    const indices = touching.map((b) => b.sectionIndex);
    return {
      entityId,
      declared: declaredSet.has(entityId),
      placed: placedSet.has(entityId),
      beatCount: touching.length,
      firstTaggedIndex: indices.length ? Math.min(...indices) : null,
      lastTaggedIndex: indices.length ? Math.max(...indices) : null,
      resolutionCount: resolving.length,
      resolutionIndex: resolving.length
        ? Math.min(...resolving.map((b) => b.sectionIndex)) : null,
      taggedBeforePayoff: firstPayoffIndex !== null &&
        indices.some((i) => i < firstPayoffIndex),
      taggedAtPayoff: firstPayoffIndex !== null &&
        indices.some((i) => i === firstPayoffIndex),
      taggedAfterPayoff: firstPayoffIndex !== null &&
        indices.some((i) => i > firstPayoffIndex),
    };
  });
  return {
    profiles,
    placedIds: sortedIds(placedSet),
    unplacedDeclared: spec.declared.filter((id) => !placedSet.has(id)),
    undeclaredPlaced: sortedIds(
      [...placedSet].filter((id) => !declaredSet.has(id))),
    resolvedIds: sortedIds(resolvedSet),
  };
};

const statusMismatchFor = (
  status: ComedyStatus,
  beatCount: number,
  hasSetupOrDevelopment: boolean,
  hasPayoff: boolean,
): boolean => {
  switch (status) {
    case "planned": return beatCount > 0;
    case "seeded":
    case "building": return !hasSetupOrDevelopment || hasPayoff;
    case "active": return beatCount === 0;
    case "paid-off": return !hasPayoff;
    case "deliberately-unpaid": return hasPayoff;
    default: return false;
  }
};

export function analyzeComedy(
  definitions: readonly ComedyDefinition[],
  sections: readonly ComedySectionRef[],
  beats: readonly ComedyBeat[],
  options: AnalyzeComedyOptions = {},
): ComedyAnalysis {
  const returnAbsent = cleanOption(
    options.returnAbsentSections, DEFAULT_COMEDY_RETURN_ABSENT_SECTIONS);
  const dormantSections = cleanOption(
    options.dormantSections, DEFAULT_COMEDY_DORMANT_SECTIONS);
  const clusterSections = cleanOption(
    options.payoffClusterSections, DEFAULT_COMEDY_PAYOFF_CLUSTER_SECTIONS);
  const sectionIndexById = new Map(sections.map((s, i) => [s.id, i]));
  const { beats: keptBeats, dropped } =
    pruneComedyBeats(beats, definitions, sections);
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

  const tracks: ComedyTrack[] = definitions.map((definition) => {
    const placed: ComedyPlacedBeat[] = keptBeats
      .filter((b) => b.comedyId === definition.id)
      .map((b) => {
        const sectionIndex = sectionIndexById.get(b.sectionId) as number;
        return {
          ...b,
          sectionIndex,
          segment: comedySegmentOf(sectionIndex, sections.length),
        };
      })
      .sort((a, b) => a.sectionIndex - b.sectionIndex ||
        (ROLE_RANK.get(a.role) as number) - (ROLE_RANK.get(b.role) as number));
    const countRoles = (roles: readonly ComedyBeatRole[]): number =>
      placed.filter((b) => inRoles(b.role, roles)).length;
    const countRole = (role: ComedyBeatRole): number =>
      placed.filter((b) => b.role === role).length;
    const setupCount = countRoles(COMEDY_SETUP_ROLES);
    const developmentCount = countRoles(COMEDY_DEVELOPMENT_ROLES);
    const payoffCount = countRoles(COMEDY_PAYOFF_ROLES);
    const aftermathCount = countRoles(COMEDY_AFTERMATH_ROLES);
    const markedIndices = [...new Set(placed.map((b) => b.sectionIndex))]
      .sort((a, b) => a - b);
    const firstBeatIndex = markedIndices[0] ?? null;
    const lastBeatIndex = markedIndices[markedIndices.length - 1] ?? null;
    const firstSetupIndex = firstIndexOf(placed,
      (b) => inRoles(b.role, COMEDY_SETUP_ROLES));
    const firstDevelopmentIndex = firstIndexOf(placed,
      (b) => inRoles(b.role, COMEDY_DEVELOPMENT_ROLES));
    const firstPayoffBeat = placed.find(
      (b) => inRoles(b.role, COMEDY_PAYOFF_ROLES)) ?? null;
    const firstPayoffIndex = firstPayoffBeat?.sectionIndex ?? null;
    const firstCallbackIndex = firstIndexOf(placed,
      (b) => inRoles(b.role, COMEDY_CALLBACK_ROLES));
    const hasBeatAfterPayoff = firstPayoffIndex !== null &&
      placed.some((b) => b.sectionIndex > firstPayoffIndex);
    const state = deriveComedyState({
      hasSetup: setupCount > 0,
      hasDevelopment: developmentCount > 0,
      hasPayoff: payoffCount > 0,
      hasBeatAfterPayoff,
      beatCount: placed.length,
    });
    const shownCount = placed.filter((b) => b.visibility === "shown").length;
    const hintedLike = placed.filter(
      (b) => b.visibility === "hinted" || b.visibility === "ambiguous").length;
    const withheldLike = placed.filter(
      (b) => b.visibility === "withheld" || b.visibility === "misread").length;
    const statusMismatch = statusMismatchFor(
      definition.status, placed.length,
      setupCount + developmentCount > 0, payoffCount > 0);
    const trailingSilence = lastBeatIndex !== null && sections.length > 0
      ? sections.length - 1 - lastBeatIndex : null;
    const dormant = !definition.archived && payoffCount === 0 &&
      (definition.status === "seeded" || definition.status === "building" ||
        definition.status === "active") &&
      trailingSilence !== null && trailingSilence >= dormantSections &&
      placed.length > 0;

    const setups = entityProfiles({
      declared: definition.declaredSetupIds,
      touched: (b) => [...b.setupIds, ...b.openSetupIds],
      resolved: (b) => b.resolvedSetupIds,
    }, placed, firstPayoffIndex);
    const payoffs = entityProfiles({
      declared: definition.declaredPayoffIds,
      touched: (b) => b.payoffIds,
      resolved: (b) => b.paidPayoffIds,
    }, placed, firstPayoffIndex);
    const callbacks = entityProfiles({
      declared: definition.declaredCallbackIds,
      touched: (b) => b.callbackIds,
      resolved: () => [],
    }, placed, firstPayoffIndex);
    const props = entityProfiles({
      declared: definition.declaredPropIds,
      touched: (b) => b.propIds,
      resolved: () => [],
    }, placed, firstPayoffIndex);
    const phrases = entityProfiles({
      declared: definition.declaredPhraseIds,
      touched: (b) => b.phraseIds,
      resolved: () => [],
    }, placed, firstPayoffIndex);

    const openSetupIdsAll = sortedIds(placed.flatMap((b) => b.openSetupIds));
    const openSetups: ComedyOpenSetupProfile[] = openSetupIdsAll.map((setupId) => {
      const openBeats = placed.filter((b) => b.openSetupIds.includes(setupId));
      const indices = openBeats.map((b) => b.sectionIndex);
      return {
        setupId,
        declared: definition.declaredSetupIds.includes(setupId),
        firstOpenIndex: indices.length ? Math.min(...indices) : null,
        lastOpenIndex: indices.length ? Math.max(...indices) : null,
        beatCount: openBeats.length,
        openAtPayoff: firstPayoffIndex !== null &&
          indices.some((i) => i === firstPayoffIndex),
        openAfterPayoff: firstPayoffIndex !== null &&
          indices.some((i) => i > firstPayoffIndex),
      };
    });

    const reachesReader = (b: ComedyPlacedBeat): boolean =>
      b.audience === "reader" || b.audience === "reader-and-cast";
    const reachesCast = (b: ComedyPlacedBeat): boolean =>
      b.audience === "cast" || b.audience === "reader-and-cast";
    const firstReaderShownIndex = firstIndexOf(placed,
      (b) => reachesReader(b) && b.visibility === "shown");
    const firstCastShownIndex = firstIndexOf(placed,
      (b) => reachesCast(b) && b.visibility === "shown");
    const intendedAudienceReached = definition.intendedAudience === "unspecified" ||
        firstPayoffBeat === null
      ? null
      : firstPayoffBeat.audience === definition.intendedAudience;

    const personIds = sortedIds([
      ...definition.performerIds, ...definition.targetIds,
      ...definition.knowerIds, ...definition.unawareIds,
      ...definition.witnessIds,
      ...placed.flatMap((b) => [
        ...b.presentIds, ...b.performerIds, ...b.targetIds,
        ...b.learnerIds, ...b.stillUnawareIds,
      ]),
    ]);
    const knowledge: ComedyKnowledgeProfile[] = personIds.map((personId) => {
      const present = placed.filter((b) => b.presentIds.includes(personId));
      const learns = placed.filter((b) => b.learnerIds.includes(personId));
      const unaware = placed.filter(
        (b) => b.stillUnawareIds.includes(personId));
      return {
        personId,
        declaredPerformer: definition.performerIds.includes(personId),
        declaredTarget: definition.targetIds.includes(personId),
        declaredKnower: definition.knowerIds.includes(personId),
        declaredUnaware: definition.unawareIds.includes(personId),
        declaredWitness: definition.witnessIds.includes(personId),
        presentCount: present.length,
        performerCount: placed.filter(
          (b) => b.performerIds.includes(personId)).length,
        targetCount: placed.filter(
          (b) => b.targetIds.includes(personId)).length,
        learnCount: learns.length,
        firstLearnIndex: learns.length
          ? Math.min(...learns.map((b) => b.sectionIndex)) : null,
        stillUnawareCount: unaware.length,
        lastStillUnawareIndex: unaware.length
          ? Math.max(...unaware.map((b) => b.sectionIndex)) : null,
        presentAtSetup: firstSetupIndex !== null &&
          present.some((b) => b.sectionIndex === firstSetupIndex),
        presentAtPayoff: firstPayoffIndex !== null &&
          present.some((b) => b.sectionIndex === firstPayoffIndex),
        performerAtPayoff: firstPayoffIndex !== null && placed.some(
          (b) => b.sectionIndex === firstPayoffIndex &&
            b.performerIds.includes(personId)),
        targetAtPayoff: firstPayoffIndex !== null && placed.some(
          (b) => b.sectionIndex === firstPayoffIndex &&
            b.targetIds.includes(personId)),
      };
    });
    const learnerIds = sortedIds(placed.flatMap((b) => b.learnerIds));
    const knowerAlsoUnawareIds = definition.knowerIds.filter(
      (id) => definition.unawareIds.includes(id));
    const witnessNotKnowerIds = definition.witnessIds.filter(
      (id) => !definition.knowerIds.includes(id));
    const performerAlsoTargetIds = definition.performerIds.filter(
      (id) => definition.targetIds.includes(id));

    const gaps: number[] = [];
    for (let i = 1; i < markedIndices.length; i += 1) {
      gaps.push((markedIndices[i] as number) - (markedIndices[i - 1] as number));
    }
    const returns: ComedyReturn[] = [];
    for (let i = 1; i < markedIndices.length; i += 1) {
      const absent = (markedIndices[i] as number) -
        (markedIndices[i - 1] as number) - 1;
      if (absent >= returnAbsent) {
        const sectionIndex = markedIndices[i] as number;
        returns.push({
          sectionIndex,
          sectionId: sections[sectionIndex]?.id ?? "",
          absentSections: absent,
        });
      }
    }
    const runs: ComedyRun[] = [];
    for (const index of markedIndices) {
      const last = runs[runs.length - 1];
      if (last && index === last.endIndex + 1) {
        last.endIndex = index;
        last.length += 1;
      } else {
        runs.push({ startIndex: index, endIndex: index, length: 1 });
      }
    }
    const segmentProfiles: ComedySegmentProfile[] = COMEDY_SEGMENTS.map(
      (segment) => {
        const inSegment = placed.filter((b) => b.segment === segment);
        return {
          segment,
          sectionCount: sections.filter(
            (_, i) => comedySegmentOf(i, sections.length) === segment).length,
          beatCount: inSegment.length,
          markedSectionCount: new Set(inSegment.map((b) => b.sectionIndex)).size,
          setupCount: inSegment.filter(
            (b) => inRoles(b.role, COMEDY_SETUP_ROLES)).length,
          developmentCount: inSegment.filter(
            (b) => inRoles(b.role, COMEDY_DEVELOPMENT_ROLES)).length,
          payoffCount: inSegment.filter(
            (b) => inRoles(b.role, COMEDY_PAYOFF_ROLES)).length,
          aftermathCount: inSegment.filter(
            (b) => inRoles(b.role, COMEDY_AFTERMATH_ROLES)).length,
        };
      });
    const weightTotal = placed.reduce((sum, b) => sum + b.weight, 0);
    let weightDirection: ComedyTrack["weightDirection"] = null;
    if (placed.length >= 2) {
      const half = Math.floor(placed.length / 2);
      const firstMean = placed.slice(0, half)
        .reduce((s, b) => s + b.weight, 0) / half;
      const secondMean = placed.slice(half)
        .reduce((s, b) => s + b.weight, 0) / (placed.length - half);
      weightDirection = secondMean > firstMean ? "rising"
        : secondMean < firstMean ? "falling" : "flat";
    }
    const visibilityTransitions: ComedyVisibilityTransition[] = [];
    for (let i = 1; i < placed.length; i += 1) {
      const prev = placed[i - 1] as ComedyPlacedBeat;
      const curr = placed[i] as ComedyPlacedBeat;
      if (curr.visibility !== prev.visibility) {
        visibilityTransitions.push({
          sectionIndex: curr.sectionIndex,
          sectionId: curr.sectionId,
          from: prev.visibility,
          to: curr.visibility,
        });
      }
    }
    const repetitionIndices = [...new Set(placed
      .filter((b) => b.role === "repetition" || b.role === "variation" ||
        b.role === "callback")
      .map((b) => b.sectionIndex))].sort((a, b) => a - b);
    const repetitionGaps: number[] = [];
    for (let i = 1; i < repetitionIndices.length; i += 1) {
      repetitionGaps.push(
        (repetitionIndices[i] as number) - (repetitionIndices[i - 1] as number));
    }
    const beatPresentBeatIds = sortedIds(
      placed.flatMap((b) => b.presentBeatIds));
    const declaredFields = comedyDeclaredFields(definition);

    const notes: ComedyDepthNote[] = [];
    if (statusMismatch) {
      notes.push({
        code: "comedy-status-mismatch", severity: "info",
        message: `Declared status "${definition.status}" and derived state "${state}" tell different stories.`,
        refId: definition.id,
      });
    }
    if (knowerAlsoUnawareIds.length > 0) {
      notes.push({
        code: "comedy-knower-also-unaware", severity: "warn",
        message: "Someone is declared both in on the joke and not in on it.",
        refId: definition.id,
      });
    }
    const learnerAlsoUnaware = placed.some((b) =>
      b.learnerIds.some((id) => b.stillUnawareIds.includes(id)));
    if (learnerAlsoUnaware) {
      notes.push({
        code: "comedy-learner-also-unaware", severity: "warn",
        message: "A beat tags someone as both getting it and still not in on it.",
        refId: definition.id,
      });
    }
    const undeclaredCount = setups.undeclaredPlaced.length +
      payoffs.undeclaredPlaced.length + callbacks.undeclaredPlaced.length +
      props.undeclaredPlaced.length + phrases.undeclaredPlaced.length;
    if (undeclaredCount > 0) {
      notes.push({
        code: "comedy-undeclared-placed", severity: "info",
        message: "Beats place setups, payoffs, callbacks, props, or phrases the definition does not declare.",
        refId: definition.id,
      });
    }
    if (dormant) {
      notes.push({
        code: "comedy-dormant", severity: "info",
        message: "Still in play by its declared status, with a long trailing silence.",
        refId: definition.id,
      });
    }

    return {
      comedyId: definition.id,
      name: definition.name,
      kind: definition.kind,
      declaredStatus: definition.status,
      scope: definition.scope,
      scopeLabel: definition.scopeLabel,
      intendedAudience: definition.intendedAudience,
      archived: definition.archived,
      declaredFields: declaredFields.declared,
      missingFields: declaredFields.missing,
      state,
      payoffShape: classifyComedyPayoffShape({
        sectionCount: sections.length,
        beatCount: placed.length,
        payoffIndex: firstPayoffIndex,
      }),
      balance: classifyComedyBalance({
        beatCount: placed.length, setupCount, developmentCount,
        payoffCount, aftermathCount,
      }),
      spacingClass: classifyComedySpacing({ markedIndices }),
      visibilityClass: classifyComedyVisibility({
        beatCount: placed.length, shownCount,
        hintedCount: hintedLike, withheldCount: withheldLike,
      }),
      aftermath: classifyComedyAftermath({
        beatCount: placed.length, payoffIndex: firstPayoffIndex,
        lastBeatIndex, firstBeatIndex,
      }),
      statusMismatch,
      dormant,
      beats: placed,
      beatCount: placed.length,
      sectionCount: markedIndices.length,
      coverage: share(markedIndices.length, sections.length),
      roleMix: mixOf(placed.map((b) => b.role), COMEDY_BEAT_ROLES),
      visibilityMix: mixOf(placed.map((b) => b.visibility), COMEDY_VISIBILITIES),
      audienceMix: mixOf(placed.map((b) => b.audience), COMEDY_AUDIENCES),
      recognitionMix: mixOf(
        placed.map((b) => b.recognition), COMEDY_RECOGNITIONS),
      setupCount,
      developmentCount,
      payoffCount,
      punchlineCount: countRoles(COMEDY_PUNCHLINE_ROLES),
      callbackCount: countRoles(COMEDY_CALLBACK_ROLES),
      aftermathCount,
      knowledgeCount: countRoles(COMEDY_KNOWLEDGE_ROLES),
      misunderstandingCount: countRole("misunderstanding"),
      repetitionCount: countRole("repetition"),
      variationCount: countRole("variation"),
      reversalCount: countRole("reversal"),
      reactionCount: countRole("reaction"),
      recognizedCount: placed.filter(
        (b) => b.recognition === "recognized").length,
      unrecognizedCount: placed.filter(
        (b) => b.recognition === "unrecognized").length,
      misrecognizedCount: placed.filter(
        (b) => b.recognition === "misrecognized").length,
      shownVisibilityCount: shownCount,
      hintedVisibilityCount: placed.filter(
        (b) => b.visibility === "hinted").length,
      withheldVisibilityCount: placed.filter(
        (b) => b.visibility === "withheld").length,
      misreadVisibilityCount: placed.filter(
        (b) => b.visibility === "misread").length,
      finalBeatRole: placed[placed.length - 1]?.role ?? null,
      payoffVisibility: firstPayoffBeat?.visibility ?? null,
      payoffAudience: firstPayoffBeat?.audience ?? null,
      payoffRecognition: firstPayoffBeat?.recognition ?? null,
      payoffWeight: firstPayoffBeat?.weight ?? null,
      markedIndices,
      firstBeatIndex,
      lastBeatIndex,
      firstSetupIndex,
      firstDevelopmentIndex,
      firstPayoffIndex,
      firstCallbackIndex,
      firstPayoffPosition: firstPayoffIndex !== null
        ? positionOf(firstPayoffIndex, sections.length) : null,
      targetPayoffPosition: definition.targetPayoffPosition,
      placementDelta: firstPayoffIndex !== null &&
          definition.targetPayoffPosition !== null
        ? round2(positionOf(firstPayoffIndex, sections.length) -
            definition.targetPayoffPosition)
        : null,
      setupToPayoffSections: spanBetween(firstSetupIndex, firstPayoffIndex),
      setupToPayoffShare: firstSetupIndex !== null && firstPayoffIndex !== null &&
          sections.length > 1
        ? round4((firstPayoffIndex - firstSetupIndex) / (sections.length - 1))
        : null,
      setupToPayoffWords: wordSpan(firstSetupIndex, firstPayoffIndex),
      misunderstandingToPayoffSections: spanBetween(
        firstIndexOf(placed, (b) => b.role === "misunderstanding"),
        firstPayoffIndex),
      escalationToPayoffSections: spanBetween(
        firstIndexOf(placed, (b) => b.role === "escalation"),
        firstPayoffIndex),
      payoffToCallbackSections: spanBetween(
        firstPayoffIndex, firstCallbackIndex),
      repetitionGaps,
      meanRepetitionGap: repetitionGaps.length
        ? round2(repetitionGaps.reduce((s, g) => s + g, 0) /
            repetitionGaps.length)
        : null,
      aftermathTailSections: spanBetween(firstPayoffIndex, lastBeatIndex),
      beatsBeforePayoff: firstPayoffIndex === null ? placed.length
        : placed.filter((b) => b.sectionIndex < firstPayoffIndex).length,
      beatsAfterPayoff: firstPayoffIndex === null ? 0
        : placed.filter((b) => b.sectionIndex > firstPayoffIndex).length,
      developmentBeforePayoffCount: firstPayoffIndex === null
        ? developmentCount
        : placed.filter((b) => b.sectionIndex < firstPayoffIndex &&
            inRoles(b.role, COMEDY_DEVELOPMENT_ROLES)).length,
      setupBeforePayoffCount: firstPayoffIndex === null
        ? setupCount
        : placed.filter((b) => b.sectionIndex < firstPayoffIndex &&
            inRoles(b.role, COMEDY_SETUP_ROLES)).length,
      declaredSetupIds: [...definition.declaredSetupIds],
      placedSetupIds: setups.placedIds,
      unplacedDeclaredSetupIds: setups.unplacedDeclared,
      undeclaredPlacedSetupIds: setups.undeclaredPlaced,
      setupPlacementShare: definition.declaredSetupIds.length
        ? share(definition.declaredSetupIds.length -
            setups.unplacedDeclared.length,
            definition.declaredSetupIds.length)
        : null,
      setups: setups.profiles,
      resolvedSetupIds: setups.resolvedIds,
      unresolvedSetupIds: sortedIds([...definition.declaredSetupIds,
        ...setups.placedIds].filter(
          (id) => !setups.resolvedIds.includes(id))),
      declaredPayoffIds: [...definition.declaredPayoffIds],
      placedPayoffIds: payoffs.placedIds,
      unplacedDeclaredPayoffIds: payoffs.unplacedDeclared,
      undeclaredPlacedPayoffIds: payoffs.undeclaredPlaced,
      payoffPlacementShare: definition.declaredPayoffIds.length
        ? share(definition.declaredPayoffIds.length -
            payoffs.unplacedDeclared.length,
            definition.declaredPayoffIds.length)
        : null,
      payoffs: payoffs.profiles,
      paidPayoffIds: payoffs.resolvedIds,
      unpaidPayoffIds: sortedIds([...definition.declaredPayoffIds,
        ...payoffs.placedIds].filter(
          (id) => !payoffs.resolvedIds.includes(id))),
      declaredCallbackIds: [...definition.declaredCallbackIds],
      placedCallbackIds: callbacks.placedIds,
      unplacedDeclaredCallbackIds: callbacks.unplacedDeclared,
      undeclaredPlacedCallbackIds: callbacks.undeclaredPlaced,
      callbacks: callbacks.profiles,
      declaredPropIds: [...definition.declaredPropIds],
      placedPropIds: props.placedIds,
      unplacedDeclaredPropIds: props.unplacedDeclared,
      undeclaredPlacedPropIds: props.undeclaredPlaced,
      props: props.profiles,
      declaredPhraseIds: [...definition.declaredPhraseIds],
      placedPhraseIds: phrases.placedIds,
      unplacedDeclaredPhraseIds: phrases.unplacedDeclared,
      undeclaredPlacedPhraseIds: phrases.undeclaredPlaced,
      phrases: phrases.profiles,
      openSetups,
      setupsOpenAtPayoff: openSetups.filter((s) => s.openAtPayoff)
        .map((s) => s.setupId),
      setupsOpenAfterPayoff: openSetups.filter((s) => s.openAfterPayoff)
        .map((s) => s.setupId),
      firstReaderHintIndex: firstIndexOf(placed, (b) => reachesReader(b) &&
        (b.visibility === "hinted" || b.visibility === "ambiguous")),
      firstReaderShownIndex,
      firstCastHintIndex: firstIndexOf(placed, (b) => reachesCast(b) &&
        (b.visibility === "hinted" || b.visibility === "ambiguous")),
      firstCastShownIndex,
      readerCastKnowledgeGap: firstReaderShownIndex !== null &&
          firstCastShownIndex !== null
        ? firstCastShownIndex - firstReaderShownIndex : null,
      readerShownBeatCount: placed.filter(
        (b) => reachesReader(b) && b.visibility === "shown").length,
      castShownBeatCount: placed.filter(
        (b) => reachesCast(b) && b.visibility === "shown").length,
      readerHintBeatCount: placed.filter((b) => reachesReader(b) &&
        (b.visibility === "hinted" || b.visibility === "ambiguous")).length,
      castHintBeatCount: placed.filter((b) => reachesCast(b) &&
        (b.visibility === "hinted" || b.visibility === "ambiguous")).length,
      intendedAudienceReached,
      knowledge,
      learnerIds,
      neverLearnedIds: definition.unawareIds.filter(
        (id) => !learnerIds.includes(id)),
      knowerAlsoUnawareIds,
      witnessNotKnowerIds,
      performerAlsoTargetIds,
      declaredPresentBeatIds: [...definition.linkedPresentBeatIds],
      beatPresentBeatIds,
      presentBeatIds: sortedIds([
        ...definition.linkedPresentBeatIds, ...beatPresentBeatIds]),
      unlinkedPresentLinkBeatCount: placed.filter(
        (b) => inRoles(b.role, COMEDY_PRESENT_LINK_ROLES) &&
          b.presentBeatIds.length === 0).length,
      gaps,
      meanGap: gaps.length
        ? round2(gaps.reduce((s, g) => s + g, 0) / gaps.length) : null,
      maxGap: gaps.length ? Math.max(...gaps) : null,
      longestAbsence: gaps.length ? Math.max(...gaps) - 1 : null,
      returns,
      runs,
      longestRun: runs.length ? Math.max(...runs.map((r) => r.length)) : 0,
      leadingSilence: firstBeatIndex,
      trailingSilence,
      segmentProfiles,
      segmentShares: {
        opening: share(segmentProfiles[0]?.beatCount ?? 0, placed.length),
        middle: share(segmentProfiles[1]?.beatCount ?? 0, placed.length),
        closing: share(segmentProfiles[2]?.beatCount ?? 0, placed.length),
      },
      weightTotal,
      meanWeight: placed.length ? round2(weightTotal / placed.length) : null,
      weightDirection,
      visibilityTransitions,
      notes,
    };
  });

  const spacingOf = (
    pick: (t: ComedyTrack) => number | null,
  ): ComedySpacing => {
    const entries: ComedySpacingEntry[] = tracks
      .flatMap((t) => {
        const index = pick(t);
        return index === null ? [] : [{
          comedyId: t.comedyId,
          sectionIndex: index,
          sectionId: sections[index]?.id ?? "",
        }];
      })
      .sort((a, b) => a.sectionIndex - b.sectionIndex ||
        a.comedyId.localeCompare(b.comedyId));
    const gaps: number[] = [];
    for (let i = 1; i < entries.length; i += 1) {
      gaps.push((entries[i] as ComedySpacingEntry).sectionIndex -
        (entries[i - 1] as ComedySpacingEntry).sectionIndex);
    }
    const sortedGaps = [...gaps].sort((a, b) => a - b);
    const median = sortedGaps.length === 0 ? null
      : sortedGaps.length % 2 === 1
        ? sortedGaps[Math.floor(sortedGaps.length / 2)] as number
        : round2(((sortedGaps[sortedGaps.length / 2 - 1] as number) +
            (sortedGaps[sortedGaps.length / 2] as number)) / 2);
    const clusteredPairs: ComedyClusteredPair[] = [];
    for (let i = 0; i < entries.length; i += 1) {
      for (let j = i + 1; j < entries.length; j += 1) {
        const a = entries[i] as ComedySpacingEntry;
        const b = entries[j] as ComedySpacingEntry;
        const distance = b.sectionIndex - a.sectionIndex;
        if (distance <= clusterSections) {
          clusteredPairs.push({ aId: a.comedyId, bId: b.comedyId, distance });
        }
      }
    }
    return {
      entries,
      gaps,
      stats: {
        count: gaps.length,
        mean: gaps.length
          ? round2(gaps.reduce((s, g) => s + g, 0) / gaps.length) : null,
        median,
        min: gaps.length ? Math.min(...gaps) : null,
        max: gaps.length ? Math.max(...gaps) : null,
      },
      clusteredPairs,
    };
  };

  const allPlaced = tracks.flatMap((t) => t.beats);
  const sectionProfiles: ComedySectionProfile[] = sections.map((section, i) => {
    const inSection = allPlaced.filter((b) => b.sectionIndex === i);
    return {
      sectionId: section.id,
      sectionIndex: i,
      segment: comedySegmentOf(i, sections.length),
      beatCount: inSection.length,
      comedyIds: sortedIds(inSection.map((b) => b.comedyId)),
      setupCount: inSection.filter(
        (b) => inRoles(b.role, COMEDY_SETUP_ROLES)).length,
      developmentCount: inSection.filter(
        (b) => inRoles(b.role, COMEDY_DEVELOPMENT_ROLES)).length,
      payoffCount: inSection.filter(
        (b) => inRoles(b.role, COMEDY_PAYOFF_ROLES)).length,
      aftermathCount: inSection.filter(
        (b) => inRoles(b.role, COMEDY_AFTERMATH_ROLES)).length,
      shownCount: inSection.filter((b) => b.visibility === "shown").length,
      hintedCount: inSection.filter(
        (b) => b.visibility === "hinted" || b.visibility === "ambiguous").length,
      withheldCount: inSection.filter(
        (b) => b.visibility === "withheld" || b.visibility === "misread").length,
    };
  });
  const segmentProfiles: ComedySegmentProfile[] = COMEDY_SEGMENTS.map(
    (segment) => {
      const inSegment = allPlaced.filter((b) => b.segment === segment);
      return {
        segment,
        sectionCount: sections.filter(
          (_, i) => comedySegmentOf(i, sections.length) === segment).length,
        beatCount: inSegment.length,
        markedSectionCount: new Set(inSegment.map((b) => b.sectionIndex)).size,
        setupCount: inSegment.filter(
          (b) => inRoles(b.role, COMEDY_SETUP_ROLES)).length,
        developmentCount: inSegment.filter(
          (b) => inRoles(b.role, COMEDY_DEVELOPMENT_ROLES)).length,
        payoffCount: inSegment.filter(
          (b) => inRoles(b.role, COMEDY_PAYOFF_ROLES)).length,
        aftermathCount: inSegment.filter(
          (b) => inRoles(b.role, COMEDY_AFTERMATH_ROLES)).length,
      };
    });

  const cooccurrence: ComedyCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i += 1) {
    for (let j = i + 1; j < tracks.length; j += 1) {
      const a = tracks[i] as ComedyTrack;
      const b = tracks[j] as ComedyTrack;
      const aSections = new Set(a.markedIndices);
      const same = b.markedIndices.filter((x) => aSections.has(x));
      if (same.length > 0) {
        cooccurrence.push({
          aId: a.comedyId, bId: b.comedyId, relation: "same-section",
          count: same.length,
          sharedIds: same.map((x) => sections[x]?.id ?? ""),
        });
      }
      let adjacent = 0;
      for (const x of a.markedIndices) {
        for (const y of b.markedIndices) {
          if (Math.abs(x - y) === 1) adjacent += 1;
        }
      }
      if (adjacent > 0) {
        cooccurrence.push({
          aId: a.comedyId, bId: b.comedyId,
          relation: "adjacent-sections", count: adjacent, sharedIds: [],
        });
      }
      const sharedPresent = a.presentBeatIds.filter(
        (id) => b.presentBeatIds.includes(id));
      if (sharedPresent.length > 0) {
        cooccurrence.push({
          aId: a.comedyId, bId: b.comedyId,
          relation: "shared-present-beat",
          count: sharedPresent.length, sharedIds: sharedPresent,
        });
      }
      const aPeople = new Set(a.knowledge.map((k) => k.personId));
      const sharedPeople = b.knowledge.map((k) => k.personId)
        .filter((id) => aPeople.has(id));
      if (sharedPeople.length > 0) {
        cooccurrence.push({
          aId: a.comedyId, bId: b.comedyId, relation: "shared-person",
          count: sharedPeople.length, sharedIds: sortedIds(sharedPeople),
        });
      }
    }
  }

  const payoffSpacing = spacingOf((t) => t.firstPayoffIndex);
  const notes: ComedyDepthNote[] = [];
  if (dropped.length > 0) {
    notes.push({
      code: "comedy-dropped-beats", severity: "warn",
      message: "Beats pointing at unknown records or sections were dropped.",
      refId: null,
    });
  }
  if (sections.length === 0 && definitions.length > 0) {
    notes.push({
      code: "comedy-no-sections", severity: "info",
      message: "Comedy records are declared but no sections were supplied.",
      refId: null,
    });
  }
  const nameCounts = new Map<string, number>();
  for (const d of definitions) {
    const key = comedyNameKey(d.name);
    nameCounts.set(key, (nameCounts.get(key) ?? 0) + 1);
  }
  if ([...nameCounts.values()].some((c) => c > 1)) {
    notes.push({
      code: "comedy-duplicate-name", severity: "info",
      message: "Two or more comedy records share a name.",
      refId: null,
    });
  }
  if (payoffSpacing.clusteredPairs.length > 0) {
    notes.push({
      code: "comedy-payoff-cluster", severity: "info",
      message: "First payoffs of distinct records land close together.",
      refId: null,
    });
  }
  const unplacedIds = tracks.filter((t) => t.beatCount === 0)
    .map((t) => t.comedyId);
  if (unplacedIds.length > 0 && sections.length > 0) {
    notes.push({
      code: "comedy-unplaced", severity: "info",
      message: "Some declared comedy records have no beats yet.",
      refId: null,
    });
  }

  const markedSectionCount = new Set(allPlaced.map((b) => b.sectionIndex)).size;
  return {
    sectionCount: sections.length,
    comedyCount: definitions.length,
    activeComedyCount: definitions.filter((d) => !d.archived).length,
    archivedComedyCount: definitions.filter((d) => d.archived).length,
    beatCount: allPlaced.length,
    markedSectionCount,
    coverage: share(markedSectionCount, sections.length),
    tracks,
    kindMix: mixOf(definitions.map((d) => d.kind), COMEDY_KINDS),
    statusMix: mixOf(definitions.map((d) => d.status), COMEDY_STATUSES),
    scopeMix: mixOf(definitions.map((d) => d.scope), COMEDY_SCOPES),
    stateMix: mixOf(tracks.map((t) => t.state), COMEDY_DERIVED_STATES),
    payoffShapeMix: mixOf(tracks.map((t) => t.payoffShape), COMEDY_PAYOFF_SHAPES),
    balanceMix: mixOf(tracks.map((t) => t.balance), COMEDY_BALANCES),
    spacingMix: mixOf(tracks.map((t) => t.spacingClass), COMEDY_SPACING_CLASSES),
    visibilityMix: mixOf(
      tracks.map((t) => t.visibilityClass), COMEDY_VISIBILITY_CLASSES),
    aftermathMix: mixOf(tracks.map((t) => t.aftermath), COMEDY_AFTERMATHS),
    roleMix: mixOf(allPlaced.map((b) => b.role), COMEDY_BEAT_ROLES),
    beatVisibilityMix: mixOf(
      allPlaced.map((b) => b.visibility), COMEDY_VISIBILITIES),
    beatAudienceMix: mixOf(allPlaced.map((b) => b.audience), COMEDY_AUDIENCES),
    beatRecognitionMix: mixOf(
      allPlaced.map((b) => b.recognition), COMEDY_RECOGNITIONS),
    setupSpacing: spacingOf((t) => t.firstSetupIndex),
    payoffSpacing,
    callbackSpacing: spacingOf((t) => t.firstCallbackIndex),
    segmentProfiles,
    segmentShares: {
      opening: share(segmentProfiles[0]?.beatCount ?? 0, allPlaced.length),
      middle: share(segmentProfiles[1]?.beatCount ?? 0, allPlaced.length),
      closing: share(segmentProfiles[2]?.beatCount ?? 0, allPlaced.length),
    },
    sectionProfiles,
    cooccurrence,
    concentration: comedyConcentration(
      tracks.map((t) => ({ comedyId: t.comedyId, beatCount: t.beatCount }))),
    unplacedIds,
    dormantIds: tracks.filter((t) => t.dormant).map((t) => t.comedyId),
    droppedBeatCount: dropped.length,
    notes,
  };
}

export function comedyTrackFor(
  analysis: ComedyAnalysis,
  comedyId: string,
): ComedyTrack | null {
  return analysis.tracks.find((t) => t.comedyId === comedyId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles, report, comparison                                  */
/* ------------------------------------------------------------------ */

export type ComedyGroupBy = "kind" | "status" | "scope" | "chapter";

export interface ComedyGroupProfile {
  groupId: string;
  comedyIds: string[];
  beatCount: number;
  markedSectionCount: number;
  setupCount: number;
  developmentCount: number;
  payoffCount: number;
  aftermathCount: number;
  firstBeatIndex: number | null;
  lastBeatIndex: number | null;
}

export function comedyGroupProfiles(
  analysis: ComedyAnalysis,
  sections: readonly ComedySectionRef[],
  groupBy: ComedyGroupBy,
): ComedyGroupProfile[] {
  const groups = new Map<string, ComedyPlacedBeat[]>();
  const groupComedies = new Map<string, Set<string>>();
  const add = (groupId: string, beat: ComedyPlacedBeat): void => {
    const list = groups.get(groupId) ?? [];
    list.push(beat);
    groups.set(groupId, list);
    const ids = groupComedies.get(groupId) ?? new Set<string>();
    ids.add(beat.comedyId);
    groupComedies.set(groupId, ids);
  };
  for (const track of analysis.tracks) {
    for (const beat of track.beats) {
      const groupId = groupBy === "kind" ? track.kind
        : groupBy === "status" ? track.declaredStatus
        : groupBy === "scope" ? track.scope
        : sections[beat.sectionIndex]?.chapterId || "(none)";
      add(groupId, beat);
    }
    if (groupBy !== "chapter" && track.beats.length === 0) {
      const groupId = groupBy === "kind" ? track.kind
        : groupBy === "status" ? track.declaredStatus : track.scope;
      if (!groups.has(groupId)) groups.set(groupId, []);
      const ids = groupComedies.get(groupId) ?? new Set<string>();
      ids.add(track.comedyId);
      groupComedies.set(groupId, ids);
    }
  }
  return [...groups.entries()]
    .map(([groupId, groupBeats]) => ({
      groupId,
      comedyIds: sortedIds(groupComedies.get(groupId) ?? []),
      beatCount: groupBeats.length,
      markedSectionCount: new Set(groupBeats.map((b) => b.sectionIndex)).size,
      setupCount: groupBeats.filter(
        (b) => inRoles(b.role, COMEDY_SETUP_ROLES)).length,
      developmentCount: groupBeats.filter(
        (b) => inRoles(b.role, COMEDY_DEVELOPMENT_ROLES)).length,
      payoffCount: groupBeats.filter(
        (b) => inRoles(b.role, COMEDY_PAYOFF_ROLES)).length,
      aftermathCount: groupBeats.filter(
        (b) => inRoles(b.role, COMEDY_AFTERMATH_ROLES)).length,
      firstBeatIndex: groupBeats.length
        ? Math.min(...groupBeats.map((b) => b.sectionIndex)) : null,
      lastBeatIndex: groupBeats.length
        ? Math.max(...groupBeats.map((b) => b.sectionIndex)) : null,
    }))
    .sort((a, b) => b.beatCount - a.beatCount ||
      a.groupId.localeCompare(b.groupId));
}

export interface ComedyDepthReport {
  analysis: ComedyAnalysis;
  kindProfiles: ComedyGroupProfile[];
  statusProfiles: ComedyGroupProfile[];
  scopeProfiles: ComedyGroupProfile[];
  chapterProfiles: ComedyGroupProfile[];
}

export function buildComedyDepthReport(input: {
  definitions: readonly ComedyDefinition[];
  sections: readonly ComedySectionRef[];
  beats: readonly ComedyBeat[];
  options?: AnalyzeComedyOptions;
}): ComedyDepthReport {
  const analysis = analyzeComedy(
    input.definitions, input.sections, input.beats, input.options);
  return {
    analysis,
    kindProfiles: comedyGroupProfiles(analysis, input.sections, "kind"),
    statusProfiles: comedyGroupProfiles(analysis, input.sections, "status"),
    scopeProfiles: comedyGroupProfiles(analysis, input.sections, "scope"),
    chapterProfiles: comedyGroupProfiles(analysis, input.sections, "chapter"),
  };
}

export interface ComedyTrackDelta {
  comedyId: string;
  beatCountBefore: number;
  beatCountAfter: number;
  beatCountDelta: number;
  stateBefore: ComedyDerivedState;
  stateAfter: ComedyDerivedState;
  firstSetupIndexBefore: number | null;
  firstSetupIndexAfter: number | null;
  firstPayoffIndexBefore: number | null;
  firstPayoffIndexAfter: number | null;
  coverageBefore: number;
  coverageAfter: number;
}

export interface ComedyComparison {
  addedIds: string[];
  removedIds: string[];
  commonIds: string[];
  beatCountDelta: number;
  coverageDelta: number;
  deltas: ComedyTrackDelta[];
  stateChanges: ComedyTrackDelta[];
}

export function compareComedyAnalyses(
  before: ComedyAnalysis,
  after: ComedyAnalysis,
): ComedyComparison {
  const beforeById = new Map(before.tracks.map((t) => [t.comedyId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.comedyId, t]));
  const addedIds = sortedIds(
    [...afterById.keys()].filter((id) => !beforeById.has(id)));
  const removedIds = sortedIds(
    [...beforeById.keys()].filter((id) => !afterById.has(id)));
  const commonIds = sortedIds(
    [...beforeById.keys()].filter((id) => afterById.has(id)));
  const deltas: ComedyTrackDelta[] = commonIds.map((comedyId) => {
    const b = beforeById.get(comedyId) as ComedyTrack;
    const a = afterById.get(comedyId) as ComedyTrack;
    return {
      comedyId,
      beatCountBefore: b.beatCount,
      beatCountAfter: a.beatCount,
      beatCountDelta: a.beatCount - b.beatCount,
      stateBefore: b.state,
      stateAfter: a.state,
      firstSetupIndexBefore: b.firstSetupIndex,
      firstSetupIndexAfter: a.firstSetupIndex,
      firstPayoffIndexBefore: b.firstPayoffIndex,
      firstPayoffIndexAfter: a.firstPayoffIndex,
      coverageBefore: b.coverage,
      coverageAfter: a.coverage,
    };
  });
  return {
    addedIds,
    removedIds,
    commonIds,
    beatCountDelta: after.beatCount - before.beatCount,
    coverageDelta: round4(after.coverage - before.coverage),
    deltas,
    stateChanges: deltas.filter((d) => d.stateBefore !== d.stateAfter),
  };
}
