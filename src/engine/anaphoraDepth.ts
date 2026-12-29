// Anaphora depth analyzer (repetition schemes read in depth —
// anaphora, epistrophe, symploce, anadiplosis, epanalepsis,
// epizeuxis, diacope, ploce, polyptoton, antimetabole,
// mesodiplosis, and conduplicatio — together with the framing
// wording that announces, cycles, summons, or refuses a return,
// the writer's declared schemes read against the page, and the
// named architectures repetition can take across a whole piece.
// Descriptive readings in the engine's §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this one
// is careful not to re-read it:
//   - engine/rhetoric.ts reads twenty figures as hits over
//     punctuation segments, these schemes among them. Here a hit
//     is only the starting point: runs are read for their anchor
//     length and lightness, what changes around the anchor, how
//     openings and endings return after other units intervene,
//     which schemes meet inside a unit, what framing stands
//     beside them, and whether a scheme the writer declared
//     stands at its stated wording.
//   - engine/prosody.ts reads repeated line openings and endings
//     anywhere in a piece. Here the successive run is the unit
//     of reading, and the non-successive return of an opening or
//     ending word is reported beside it as an anchor family, so
//     the drumbeat and the refrain-shaped return stay distinct.
//   - engine/refrainDepth.ts follows whole lines that return.
//     Here the returning thing is smaller — an opening, a
//     landing, a handed-over word, a root in a changed form —
//     and a whole line returning unchanged is named as an exact
//     repeat inside the run that contains it, not followed as a
//     refrain.
//   - engine/cadenceDepth.ts reads phrase lengths and pauses;
//     engine/motifDepth.ts follows a word's company. Here word
//     families are borrowed only to see polyptoton, the same
//     root returning in a changed form.
// This module asks the repetition questions those leave open,
// over written lines that may carry a voice label, a section,
// and a stanza position, each line read as the clauses its
// punctuation marks:
//   - scheme catalog and inventory: twelve schemes with their
//     traditions, operational definitions, limits, and
//     counter-readings, and every instance of each standing in
//     the piece, with anchor, units, lines, voices, sections,
//     and the plain reading beside the scheme reading;
//   - openings, endings, and middles: anaphora, epistrophe,
//     symploce, mesodiplosis, and conduplicatio runs — anchor
//     length, light anchors set aside and counted, what varies
//     around the anchor — plus opening and ending anchor
//     families returning across the whole piece with their gaps;
//   - handovers, frames, and mirrors: anadiplosis links and
//     chains, epanalepsis bookends, antimetabole reversals;
//   - within-unit repetition: epizeuxis, diacope, ploce, and
//     polyptoton, read by distance and by root;
//   - framing and voice: wording that announces a return
//     ("again and again", "say it again"), cycles it ("day
//     after day"), summons others into it ("say it with me"),
//     refuses it ("never again"), or names the form ("refrain",
//     "chorus"), what it stands near, and which voices and
//     sections carry which schemes;
//   - declared instances: schemes the writer declares — name,
//     scheme where stated, anchor forms, a stated run length
//     where given — read against the page, with instances
//     nobody declared named;
//   - system and shapes: which schemes meet inside a unit,
//     linked groups and isolated schemes, distribution across
//     thirds, scheme succession, returning anchors, the most
//     crowded unit, and exact operational matches for named
//     repetition architectures — a paired opening, a threefold
//     opening, an opening ladder, a landing series, a woven
//     frame, a handover and its chain, a bookend unit, an
//     immediate chant, a spaced return, a mirrored pair, a root
//     turn, announced or refused repetition, mixed schemes, a
//     single scheme, voices split by scheme, a declared scheme
//     absent at its wording, an instance nobody declared, and a
//     piece with no catalogued scheme at all — every match
//     listed, none declared the piece's form or meaning.
//
// Descriptive, not a grade: there is deliberately no score,
// rank, severity, or error field anywhere in this module. A
// sermon built on one opening forty times, a lyric with a
// single doubled word, a page of plain varied sentences, and a
// draft whose every clause lands on the same word are each
// described as what they are; all of those shapes have long
// traditions behind them. Counts say where words return and in
// what arrangement; they say nothing about whether the return
// builds pressure or merely repeats, which is delivery, context,
// and listening.
//
// Honesty rules, same as the rest of the engine: a scheme here
// is an arrangement of exact normalized words, not proof of
// intent — "we came / we came" may be drumbeat, grammar, or a
// pasted draft, and every scheme carries that counter-reading
// beside its reading. Clauses are punctuation segments, not a
// grammatical parse, so a comma list reads as successive units
// and a scheme carried by syntax across a long sentence may
// pass unseen. Light anchors — a run opening only on "the" or
// landing only on "it" — need a third unit before they read as
// a scheme, and the runs set aside that way are counted, never
// silently dropped. Inflected returns ("love / loved") are
// read only as polyptoton, by shared candidate bases, with the
// guard that a derived kin word is not the root returning.
// Framing wording is a claim about how to take a return, not a
// settlement of it: "never again" can be the line the piece
// most hopes to repeat. Unlabelled lines are never assigned a
// guessed voice or section, and tables follow occurrence count
// then first appearance, or first appearance alone, never worth.
//
// Pure functions only: no storage, no DOM, no clock, no
// randomness.

import {
  motifWordBases,
  normalizeMotifWord,
  normalizeMotifWords,
} from "./motifDepth";
import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const ANAPHORA_DEPTH_VERSION = "anaphora-depth-1";

/** Written lines read in one piece; more are counted and named. */
export const MAX_ANAPHORA_LINES = 20_000;
/** Word tokens read in one piece; more are counted and named. */
export const MAX_ANAPHORA_WORDS = 200_000;
/** Instances listed per reading; the instance count stays exact. */
export const MAX_ANAPHORA_INSTANCES_LISTED = 24;
/** Anchor families listed per side; the family count stays exact. */
export const MAX_ANAPHORA_FAMILIES_LISTED = 24;
/** Framing occurrences listed; the occurrence count stays exact. */
export const MAX_ANAPHORA_FRAMING_LISTED = 24;
/** Meeting rows listed; the meeting count stays exact. */
export const MAX_ANAPHORA_MEETINGS_LISTED = 24;
/** Voice/section rows listed; the row count stays exact. */
export const MAX_ANAPHORA_GROUPS_LISTED = 128;
/** Writer-added framing signals read; more are counted and named. */
export const MAX_ADDITIONAL_ANAPHORA_SIGNALS = 64;
/** Declared instances read; more are counted and named. */
export const MAX_DECLARED_ANAPHORA_INSTANCES = 64;
/** Forms read per declared or writer-added wording list. */
export const MAX_ANAPHORA_FORMS_PER_LIST = 24;
/**
 * Word distance inside a unit across which a changed form still
 * reads as polyptoton standing beside its root.
 */
export const ANAPHORA_POLYPTOTON_WINDOW_WORDS = 6;
/**
 * Reversed-pair checks for antimetabole. Past the cap, mirrors
 * are read from the pairs checked so far and the reading says
 * so; the other schemes are never capped this way.
 */
export const MAX_ANAPHORA_MIRROR_PAIR_CHECKS = 100_000;
/** Default successive units a run needs to read as a scheme. */
export const DEFAULT_ANAPHORA_MIN_RUN = 2;
/** Default longest anchor phrase read, in words. */
export const DEFAULT_ANAPHORA_MAX_ANCHOR_WORDS = 3;
/** Default intervening words a diacope return may carry. */
export const DEFAULT_ANAPHORA_DIACOPE_MAX_GAP = 3;
/**
 * Default neighbouring written lines across which framing
 * wording still reads as standing beside a scheme instance.
 */
export const DEFAULT_ANAPHORA_FRAMING_LINE_WINDOW = 1;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type AnaphoraDepthFeatureId =
  | "scheme-inventory"
  | "openings-endings-middles"
  | "handovers-frames-mirrors"
  | "within-unit-repetition"
  | "framing-and-voice"
  | "declared-instances"
  | "system-and-shapes";

export interface AnaphoraDepthFeature {
  id: AnaphoraDepthFeatureId;
  name: string;
  /** The practice this reading comes from. Always present. */
  tradition: string;
  definition: string;
  /** How this module sees it, in plain language. */
  detection: string;
  /** Where that sight runs out. */
  limits: string;
  /** Original example written for VersoPad. */
  example: string;
  provenance: Provenance;
}

const FEATURE_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: ANAPHORA_DEPTH_VERSION,
  note: "Original authored descriptions of standard repetition schemes; no verse, speech, examples, or wording copied from any text.",
};

function feature(
  partial: Omit<AnaphoraDepthFeature, "provenance">,
): AnaphoraDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const ANAPHORA_DEPTH_FEATURES: readonly AnaphoraDepthFeature[] = [
  feature({
    id: "scheme-inventory",
    name: "Scheme inventory",
    tradition:
      "classical rhetoric's schemes of repetition, carried by oratory, sermon, slam, rap, chant, and song: the same words returning at a stated place in successive clauses",
    definition:
      "The twelve catalogued schemes a piece carries — anaphora, epistrophe, symploce, anadiplosis, epanalepsis, epizeuxis, diacope, ploce, polyptoton, antimetabole, mesodiplosis, conduplicatio — every instance with its anchor, units, lines, voices, and sections, and how the instances distribute across schemes.",
    detection:
      "Written lines are read as clauses at their punctuation. Each scheme is a stated arrangement of exact normalized words over successive clauses or inside one clause; case, punctuation, and spacing are set aside, and the units as written stand beside every instance. A run whose anchor is only function words needs a third unit, and runs set aside that way are counted.",
    limits:
      "An arrangement is observable; deliberateness is not. The same opening may be drumbeat, ordinary grammar, a list's habit, or a pasted draft, and each scheme carries that counter-reading. A scheme carried by synonym, pronoun, or syntax alone — the same idea returning in other words — is not seen here.",
    example: "we carried water / we carried fire / we carried home",
  }),
  feature({
    id: "openings-endings-middles",
    name: "Openings, endings, and middles",
    tradition:
      "the drumbeat opening and the hammered landing of oratory and song, and the key word held in the middle of successive clauses",
    definition:
      "Anaphora, epistrophe, symploce, mesodiplosis, and conduplicatio runs read for anchor length, whether the anchor is light, what changes around it, and whether units repeat in full; beside them, opening and ending anchor families — the same first or last word returning across the whole piece, successive or not — with their gaps.",
    detection:
      "Successive clauses sharing a first word form an anaphora run whose anchor is their longest common opening, up to the stated maximum; endings mirror it. Symploce needs both ends held with the middle changing somewhere. Mesodiplosis holds one content word in the interior of successive clauses; conduplicatio carries a content word across successive clauses at a changed position. Anchor families gather every clause opening or landing on the same word, with the phrase they share in common.",
    limits:
      "Successive means successive clauses as punctuated: a scheme spread over sentences with a subordinate clause between its members reads as an anchor family, not a run. A family is a return of a word, not proof of refrain craft, and the family reading says nothing about the lines between its members.",
    example: "sing for the road tonight / sing for the river tonight",
  }),
  feature({
    id: "handovers-frames-mirrors",
    name: "Handovers, frames, and mirrors",
    tradition:
      "the hinge word of argument and lament — a conclusion handed over as the next premise — the clause that closes its own circle, and the mirrored pair",
    definition:
      "Anadiplosis links and chains, where a clause's ending phrase opens the next; epanalepsis bookends, where a clause ends on the phrase it began with; and antimetabole mirrors, where two content words return in reverse order in the successive clause.",
    detection:
      "A handover is the longest phrase, up to the stated maximum and carrying a content word, that ends one clause and opens the next, neither clause consisting of the phrase alone; consecutive handovers chain into one instance with every link named. A bookend is the longest opening phrase returning as the ending without overlapping itself. A mirror is two content words whose order reverses across successive clauses, each pair named.",
    limits:
      "Only exact words hand over: a pronoun or synonym picking up the same idea is the same gesture in meaning but not the shape read here. Any two content words can reverse by accident in ordinary prose, so a mirror names its pair for the writer to weigh.",
    example: "fear leads to silence / silence leads to surrender",
  }),
  feature({
    id: "within-unit-repetition",
    name: "Within-unit repetition",
    tradition:
      "the doubled word of urgency, grief, and chant, the spaced return, and the root returning in a changed form",
    definition:
      "Epizeuxis, a word or short phrase repeated immediately; diacope, a content word returning after a few intervening words; ploce, the same word returning farther across the clause; and polyptoton, the same root in a changed form inside a clause or across successive clauses.",
    detection:
      "Distances are counted in intervening words inside one clause: none for epizeuxis, up to the stated maximum for diacope, beyond it for ploce. Bare function-word doubles are set aside, while calls and negations are kept. Polyptoton pairs different surface words whose candidate bases meet, inside the stated word window or across successive clauses, with derived kin kept apart from the root.",
    limits:
      "Whether a double is emphasis or a typing stutter is the writer's knowledge, and the reading describes the shape without a verdict either way. Ploce in the classical sense turns on a changed meaning, which spelling cannot show; here it is read by distance alone, and the limit is stated beside it.",
    example: "alone, alone, the house kept its own counsel",
  }),
  feature({
    id: "framing-and-voice",
    name: "Framing and voice",
    tradition:
      "the teller's hand on the return: wording that announces it, cycles it through time, summons others into it, refuses it, or names the form, and the voices a piece gives its schemes to",
    definition:
      "Framing wording that announces a return (\"again and again\", \"say it again\"), cycles it (\"day after day\", \"every winter\"), summons others into it (\"say it with me\", \"all together\"), refuses it (\"never again\", \"no more\"), or names the form (\"refrain\", \"chorus\"), what it stands near inside the stated window, and which voices and sections carry which schemes.",
    detection:
      "Framing signals carry their own stance and are matched against an authored catalog the writer can extend or trim. A framing occurrence reads as standing beside a scheme when an instance stands within the stated line window. Voice and section follow the labels supplied; unlabelled lines stay unlabelled.",
    limits:
      "Framing is a claim about how to take a return, not a settlement of it: \"never again\" can be the most repeated line in the piece, and \"again and again\" can describe a habit with no scheme attached. Proximity is not aim: the framing may belong to another clause entirely.",
    example: "say it again, say it with me, never again",
  }),
  feature({
    id: "declared-instances",
    name: "Declared instances",
    tradition:
      "the writer's stated design read against the draft, as declared readings elsewhere in the engine keep intention and page visibly separate",
    definition:
      "Schemes the writer declares — the name, the scheme where stated, the anchor forms, and a stated run length where given — read against the page: where the declared wording stands, which instances meet it, whether the stated length is reached, which declarations are absent at their wording, and which instances nobody declared.",
    detection:
      "Declared forms are matched as contiguous normalized words inside clauses. A declaration reads as present or absent at its stated wording, and separately as present or absent as the stated scheme when a scheme is named. An instance counts as undeclared when no declaration's form stands in its anchor or its units under a matching scheme.",
    limits:
      "A declaration is read at the wording stated: a scheme the writer carries in other words, or in structure alone, reads as absent here, and that absence describes the wording, not the intention.",
    example: "declared: anaphora on \"we carried\", run of three",
  }),
  feature({
    id: "system-and-shapes",
    name: "System and shapes",
    tradition:
      "structural reading of a piece as a field of returns: which schemes meet, which stand alone, which anchors come back, and the named architectures repetition can take across a whole draft",
    definition:
      "How the schemes present relate to each other — meetings inside a unit, linked groups, isolated schemes — how instances distribute across thirds, stanzas, voices, and sections, how schemes succeed each other, which anchors return in separate instances, the most crowded unit, and exact matches for named repetition shapes, from a paired opening to a piece with no catalogued scheme at all.",
    detection:
      "Two schemes meet when their instances share a clause; groups are the connected sets of meeting schemes. Thirds follow clause position. Each named shape states its operational rule in its definition, and every match lists the schemes, anchors, and lines that satisfy it.",
    limits:
      "Sharing a clause is not the same as interacting: an opening drumbeat and a doubled word can stand in one clause as plain sequence. Shape matches are exact readings of stated rules, offered as architectures to recognise or refuse; a piece can match several shapes, or none, without either saying how it should be built.",
    example: "a threefold opening answered by a landing series",
  }),
];

export const ANAPHORA_DEPTH_FEATURE_IDS: readonly AnaphoraDepthFeatureId[] =
  ANAPHORA_DEPTH_FEATURES.map((f) => f.id);

export function getAnaphoraDepthFeature(
  id: string,
): AnaphoraDepthFeature | null {
  return ANAPHORA_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Scheme catalog                                                      */
/* ------------------------------------------------------------------ */

/** Where in the clause the returning words stand. */
export type AnaphoraAnchorPosition =
  | "opening"
  | "ending"
  | "both-ends"
  | "handover"
  | "frame"
  | "within"
  | "middle"
  | "moving"
  | "mirror"
  | "root";

export const ANAPHORA_ANCHOR_POSITIONS: readonly AnaphoraAnchorPosition[] = [
  "opening",
  "ending",
  "both-ends",
  "handover",
  "frame",
  "within",
  "middle",
  "moving",
  "mirror",
  "root",
];

export type AnaphoraSchemeId =
  | "anaphora"
  | "epistrophe"
  | "symploce"
  | "anadiplosis"
  | "epanalepsis"
  | "epizeuxis"
  | "diacope"
  | "ploce"
  | "polyptoton"
  | "antimetabole"
  | "mesodiplosis"
  | "conduplicatio";

export interface AnaphoraScheme {
  id: AnaphoraSchemeId;
  name: string;
  /** Greek/Latin name where the tradition carries one. */
  classicalName: string;
  position: AnaphoraAnchorPosition;
  tradition: string;
  definition: string;
  /** What the tradition says the scheme can do. A possibility, not a promise. */
  effect: string;
  /** How this module sees it, in plain language. */
  detection: string;
  /** Where that sight runs out. */
  limits: string;
  /** The plain reading that stands against a scheme here. */
  counterReading: string;
  /** Original example written for VersoPad. */
  example: string;
  provenance: Provenance;
}

export const ANAPHORA_CATALOG_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: ANAPHORA_DEPTH_VERSION,
  note: "Original authored descriptions of standard repetition schemes and framing wording; writer-extensible lists, not dictionaries of figurative usage.",
};

function scheme(
  partial: Omit<AnaphoraScheme, "provenance">,
): AnaphoraScheme {
  return { ...partial, provenance: ANAPHORA_CATALOG_PROVENANCE };
}

export const ANAPHORA_SCHEMES: readonly AnaphoraScheme[] = [
  scheme({
    id: "anaphora",
    name: "Anaphora",
    classicalName: "anaphora (Greek: carrying back)",
    position: "opening",
    tradition: "oratory, sermon, slam, rap, and song: the repeated opening as drumbeat",
    definition: "Successive clauses begin with the same word or phrase.",
    effect:
      "The repeated opening sets a drumbeat the changing endings play against; pressure can build clause by clause while the ear knows where each clause starts.",
    detection:
      "Successive clauses sharing a first word, with the longest common opening phrase as the anchor, up to the stated maximum. A run opening only on function words needs a third clause; shorter light runs are counted as set aside.",
    limits:
      "Only successive clauses count as a run. The same opening returning after other clauses is read beside it as an anchor family, and a scheme carried by parallel syntax with different opening words passes unseen.",
    counterReading:
      "The same opening may be ordinary grammar, a list's habit, a pronoun doing its work, or a pasted draft; the arrangement is observed, the drumbeat is the writer's reading.",
    example: "we carried water / we carried fire / we carried home",
  }),
  scheme({
    id: "epistrophe",
    name: "Epistrophe",
    classicalName: "epistrophe / epiphora (Greek: turning back upon)",
    position: "ending",
    tradition: "oratory and song: the repeated landing, anaphora's mirror",
    definition: "Successive clauses end with the same word or phrase.",
    effect:
      "The repeated landing makes each clause arrive at the same place by a different road; the ending becomes the point every beginning argues toward.",
    detection:
      "Successive clauses sharing a last word, with the longest common ending phrase as the anchor, up to the stated maximum. A run landing only on function words needs a third clause; shorter light runs are counted as set aside.",
    limits:
      "Only successive clauses count as a run, and rhyme is not read here: endings that sound alike in different words are a sound shape, described elsewhere. The same ending returning later is an anchor family.",
    counterReading:
      "Clauses can land on the same word by grammar alone — a shared object, a place name, a pronoun — with no hammer intended; the landing is observed either way.",
    example: "we carried water home / we carried fire home",
  }),
  scheme({
    id: "symploce",
    name: "Symploce",
    classicalName: "symploce (Greek: interweaving)",
    position: "both-ends",
    tradition: "classical oratory: anaphora and epistrophe woven together",
    definition:
      "Successive clauses share both their opening and their ending, with the middle changing.",
    effect:
      "The fixed frame at both ends throws all the weight onto the words that change in the middle, so each substitution is heard at full volume.",
    detection:
      "Successive clauses of at least three words sharing a first word and a last word, the two different, not repeating in full, with the middle changing somewhere in the run. The same clauses also stand in the anaphora and epistrophe readings; symploce names the combination.",
    limits:
      "A frame shared across non-successive clauses is a refrain shape, read as anchor families here and as returning lines in the refrain reading, not as symploce.",
    counterReading:
      "A shared frame can be a form being filled in — a report's template, a prayer's settled wording — where the middle is the only news and the frame is furniture.",
    example: "sing for the road tonight / sing for the river tonight",
  }),
  scheme({
    id: "anadiplosis",
    name: "Anadiplosis",
    classicalName: "anadiplosis (Greek: doubling back)",
    position: "handover",
    tradition: "argument, lament, and chant: the conclusion handed over as the next premise",
    definition:
      "A clause ends with a word or phrase and the next clause begins with that same word or phrase.",
    effect:
      "The handed-over word becomes a hinge: what was a conclusion a moment ago turns into a premise, so chains of cause, blame, or longing can be built link by link.",
    detection:
      "Successive clauses where the longest ending phrase of one, up to the stated maximum and carrying a content word, is the opening of the next, neither clause consisting of the phrase alone. Consecutive handovers chain into one instance, every link named.",
    limits:
      "Only exact words hand over. A pronoun or synonym picking up the same idea is the same gesture in meaning but not the shape read here, and a whole clause repeated is an exact repeat, not a handover.",
    counterReading:
      "The next clause may simply start where the last one stopped because the subject has not changed; topic continuity wears the same arrangement as the hinge.",
    example: "fear leads to silence / silence leads to surrender",
  }),
  scheme({
    id: "epanalepsis",
    name: "Epanalepsis",
    classicalName: "epanalepsis (Greek: taking up again)",
    position: "frame",
    tradition: "lyric and oratory: the clause that closes its own circle",
    definition: "A clause ends with the same word or phrase it began with.",
    effect:
      "The return frames everything between as a journey out and back; the repeated word is heard the second time with the clause's whole weight behind it.",
    detection:
      "One clause of at least three words whose longest opening phrase, carrying a content word and not overlapping itself, returns as its ending.",
    limits:
      "The frame must sit inside one clause. A word opening one line and closing a later one is a larger architecture, read through anchor families and the refrain reading rather than claimed here.",
    counterReading:
      "A clause can end where it began by plain reference — the subject named again at the end for clarity — with no circle intended.",
    example: "home is wherever the road remembers home",
  }),
  scheme({
    id: "epizeuxis",
    name: "Epizeuxis",
    classicalName: "epizeuxis (Greek: fastening together)",
    position: "within",
    tradition: "chant, lament, and the called name: emphasis at its most physical",
    definition:
      "A word or short phrase is repeated immediately, with nothing between the repetitions.",
    effect:
      "Immediate repetition is a knock repeated: it can read as urgency, insistence, grief, or joy depending on the room it is said in.",
    detection:
      "The same word twice or more in a row inside one clause, or a two-word phrase repeated back to back. Bare function-word doubles are set aside and counted; negations and calls are kept, since those are the classical shape.",
    limits:
      "Repetition across a clause or line break belongs to the successive schemes. Whether a double is emphasis or a typing stutter is the writer's knowledge, described without a verdict either way.",
    counterReading:
      "A doubled word may be a stutter written honestly, a name called to two people, or a draft slip; the page shows the double, not its cause.",
    example: "alone, alone, the house kept its own counsel",
  }),
  scheme({
    id: "diacope",
    name: "Diacope",
    classicalName: "diacope (Greek: cutting in two)",
    position: "within",
    tradition: "lyric and song: the word returning across a small gap, changed by what stands between",
    definition:
      "A content word is repeated inside one clause with a few words between the repetitions.",
    effect:
      "The intervening words lean on the return: the second hearing carries the adjective, the name, or the denial that stands between the two.",
    detection:
      "Two occurrences of one content word inside a clause with at least one and at most the stated maximum of intervening words. Each neighbouring pair of occurrences is its own instance, so a triple return reads as two spaced returns.",
    limits:
      "Distance is the whole rule: a return one word past the stated maximum reads as ploce instead, and the boundary is a stated ruler, not a difference in kind the ear must hear.",
    counterReading:
      "A content word can recur inside a clause by plain reference — the road, the long road — where the second mention is grammar, not emphasis.",
    example: "home, sweet home, the gate still open",
  }),
  scheme({
    id: "ploce",
    name: "Ploce",
    classicalName: "ploce (Greek: weaving)",
    position: "within",
    tradition: "classical rhetoric: the same word woven back through a clause, often in a changed sense",
    definition:
      "A content word returns farther across one clause, past the diacope distance.",
    effect:
      "The far return can feel like the clause remembering itself; where the sense has shifted, the same spelling carries two meanings in one breath.",
    detection:
      "Two occurrences of one content word inside a clause with more intervening words than the stated diacope maximum. Sense is not read: the instance names the word, its positions, and its distance.",
    limits:
      "Classical ploce turns on a changed meaning, which spelling cannot show. A long clause about one subject will return its subject word by necessity, and those returns stand here beside the woven ones.",
    counterReading:
      "The word may return because the clause is long and the subject is one thing; necessity and weaving share the arrangement.",
    example: "the road we took in spring was not the road that brought us back",
  }),
  scheme({
    id: "polyptoton",
    name: "Polyptoton",
    classicalName: "polyptoton (Greek: many cases)",
    position: "root",
    tradition: "classical rhetoric and song: the root returning in a changed form",
    definition:
      "The same root returns in a different form — love, loving, loved — inside a clause or across successive clauses.",
    effect:
      "The changed form lets one root act, suffer, and name itself in turn; the family resemblance is heard before the grammar is parsed.",
    detection:
      "Different surface words whose candidate bases meet, neither a function word, inside the stated word window in one clause or anywhere across successive clauses. Derived kin built by suffix are kept apart from the root by the base guards.",
    limits:
      "Candidate bases are spelling families, not etymology: words that merely look related can meet, and true kin with changed spelling can pass unseen. The forms are named so the writer can weigh the kinship.",
    counterReading:
      "Inflection is ordinary grammar: a clause about loving will hold loved and lover by necessity, with no root-turn intended.",
    example: "loving the loved thing loosely, the lover learns",
  }),
  scheme({
    id: "antimetabole",
    name: "Antimetabole",
    classicalName: "antimetabole (Greek: turning about); the chiasmus shape in exact words",
    position: "mirror",
    tradition: "oratory and aphorism: the mirrored pair that locks two terms together",
    definition:
      "Two content words return in reverse order in the successive clause — A B, then B A.",
    effect:
      "The mirror makes the two terms feel locked together: each is defined by the other, and the reversal can land as wit, justice, or a trap closing.",
    detection:
      "Two content words appearing in one order in a clause and the reverse order in the successive clause, first occurrences deciding the order, each reversed pair named as its own instance.",
    limits:
      "Exact words are required; the broader grammatical mirror needs a parse this module does not claim, and any two content words can reverse by accident in ordinary prose.",
    counterReading:
      "Ordinary prose reverses word pairs constantly — the road home, home by road — where the mirror is grammar settling, not a lock closing.",
    example: "we shape our tools, and our tools shape us",
  }),
  scheme({
    id: "mesodiplosis",
    name: "Mesodiplosis",
    classicalName: "mesodiplosis (Greek: doubling in the middle)",
    position: "middle",
    tradition: "classical rhetoric: the key word held in the middle while both ends change",
    definition:
      "Successive clauses repeat the same content word in their interior, neither opening nor landing on it.",
    effect:
      "The held middle word becomes the still point both clauses turn around; beginnings and endings vary against a constant centre.",
    detection:
      "Successive clauses each carrying the same content word at an interior position, chained by that word into a maximal run. A word that opens or lands a clause belongs to the opening, ending, or moving readings instead.",
    limits:
      "Interior is a position, not a stress: the held word may sit anywhere between the ends, and a shared subject in the middle of successive clauses reads here beside a deliberate centre.",
    counterReading:
      "Successive clauses about one subject hold its name in the middle by topic alone; the centre may be the subject, not a scheme.",
    example: "the winter road was empty / the summer road was full",
  }),
  scheme({
    id: "conduplicatio",
    name: "Conduplicatio",
    classicalName: "conduplicatio (Latin: doubling together)",
    position: "moving",
    tradition: "classical rhetoric: the key word carried across successive clauses, changing its place",
    definition:
      "A content word returns across successive clauses at a changed position — opening to interior, interior to ending, ending to interior, interior to opening.",
    effect:
      "The moving key word keeps the thought in hand while its grammar changes around it; emphasis travels with the word.",
    detection:
      "Successive clauses sharing a content word whose position kind changes between them, chained by that word. Opening-to-opening is anaphora, ending-to-ending is epistrophe, and ending-to-opening is the anadiplosis handover; conduplicatio names the remaining moves.",
    limits:
      "Position kinds are coarse — opening, interior, ending — so a word moving within the interior is not read here, and a shared subject changing grammatical place reads beside a carried key word.",
    counterReading:
      "A subject naturally moves through positions as clauses proceed; the travel may be syntax, not emphasis following the word.",
    example: "bell over the water / we heard the bell at dusk",
  }),
];

export const ANAPHORA_SCHEME_IDS: readonly AnaphoraSchemeId[] =
  ANAPHORA_SCHEMES.map((entry) => entry.id);

export function getAnaphoraScheme(id: string): AnaphoraScheme | null {
  return ANAPHORA_SCHEMES.find((entry) => entry.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Framing catalog                                                     */
/* ------------------------------------------------------------------ */

/** How framing wording asks a return to be taken. */
export type AnaphoraFramingStance =
  | "announced-return"
  | "cyclical-return"
  | "call-and-response"
  | "refusal"
  | "named-form"
  | "none";

export const ANAPHORA_FRAMING_STANCES: readonly AnaphoraFramingStance[] = [
  "announced-return",
  "cyclical-return",
  "call-and-response",
  "refusal",
  "named-form",
  "none",
];

export type AnaphoraSignalOrigin = "catalog" | "writer-added";

export interface AnaphoraFramingSignal {
  id: string;
  /** Display name, usually the first wording. */
  name: string;
  stance: AnaphoraFramingStance;
  origin: AnaphoraSignalOrigin;
  /** Wordings that carry this signal; inflections gather. */
  forms: readonly string[];
  /** The framing this signal can carry, in plain language. */
  reading: string;
  /** The plain reading that stands against framing here. */
  counterReading: string;
  provenance: Provenance;
}

const STANCE_COUNTER: Record<AnaphoraFramingStance, string> = {
  "announced-return":
    "The wording may describe a habit, a noise, or an event returning in the world, with no scheme of words attached to it.",
  "cyclical-return":
    "The wording may be plain calendar or season talk — every winter the pipes freeze — where the cycle is the world's, not the wording's.",
  "call-and-response":
    "The wording may be instruction, rehearsal, or quotation, spoken once to people present, with no return built on it.",
  refusal:
    "The refusal may be plain resolve about an act, not about words; and a refused return is often the most repeated line in a piece.",
  "named-form":
    "The form word may stand in plain description, a title, or talk about another piece, naming a form this piece does not use.",
  none: "The wording may stand exactly as written, with no return framed.",
};

type FramingRow = readonly [
  id: string,
  stance: AnaphoraFramingStance,
  forms: readonly string[],
  reading: string,
];

const FRAMING_ROWS: readonly FramingRow[] = [
  // Announced return: the return named as it happens.
  ["again-and-again", "announced-return", ["again and again"], "The return announced in the act; repetition is named while it repeats."],
  ["over-and-over", "announced-return", ["over and over", "over and over again"], "The return pictured as a wheel; the wording turns as it describes turning."],
  ["once-more", "announced-return", ["once more", "one more time", "one last time"], "One further return requested or announced; the count is part of the framing."],
  ["say-it-again", "announced-return", ["say it again", "sing it again", "play it again", "do it again"], "A return demanded of a performer; the scheme is asked for by name."],
  ["repeat-after-me", "announced-return", ["repeat after me", "repeat it", "say it back"], "Repetition instructed outright; the next words are framed as an echo."],
  ["again", "announced-return", ["again"], "The bare return word; whatever it follows is framed as happening a further time."],
  ["still", "announced-return", ["still"], "Persistence marked in one word; the state is framed as continuing past expectation."],
  ["echo", "announced-return", ["echo", "echoes", "echoing"], "The return pictured as sound coming back; repetition is given a physics."],
  ["same-words", "announced-return", ["the same words", "same words", "the same song", "same old song"], "Sameness named; the wording tells the listener the return is exact."],
  // Cyclical return: the return set in time's wheel.
  ["day-after-day", "cyclical-return", ["day after day", "night after night", "year after year", "time after time"], "The return set on a calendar wheel; each cycle is framed as the last one again."],
  ["every-day", "cyclical-return", ["every day", "every night", "every morning", "every winter", "every year", "every time"], "A cycle claimed for the event; recurrence is framed as law."],
  ["always", "cyclical-return", ["always"], "Return stretched to permanence; the wording frames the state as unbroken."],
  ["forever", "cyclical-return", ["forever", "for ever"], "Return stretched past counting; the cycle is framed as endless."],
  ["round-and-round", "cyclical-return", ["round and round", "around and around", "in circles"], "The return pictured as a circle; going back is framed as going round."],
  ["come-back", "cyclical-return", ["come back", "comes back", "coming back", "back again"], "A person or thing framed as returning; the scene is set for a re-entry."],
  ["seasons-turn", "cyclical-return", ["the seasons turn", "seasons turn", "winter comes again", "spring comes again"], "The year itself framed as the returning thing; schemes stand inside its wheel."],
  // Call and response: others summoned into the return.
  ["say-it-with-me", "call-and-response", ["say it with me", "sing it with me", "sing with me", "say it together"], "Others summoned into the wording; the return is framed as shared speech."],
  ["all-together", "call-and-response", ["all together", "everybody now", "everyone now", "come on everybody"], "The room gathered for a joint return; the scheme is framed as a chorus act."],
  ["call-and-response", "call-and-response", ["call and response"], "The exchange named outright; repetition is framed as answer."],
  ["answer-me", "call-and-response", ["answer me", "answer back", "sing back"], "A reply demanded in kind; the next words are framed as a return of the call."],
  ["your-turn", "call-and-response", ["your turn", "now you", "take it"], "The wording handed to another voice; repetition is framed as relay."],
  // Refusal: the return refused, which frames it by negation.
  ["never-again", "refusal", ["never again", "not again"], "The return refused outright; the refusal frames every further occurrence."],
  ["no-more", "refusal", ["no more", "no longer"], "Continuation refused; the wording draws a line the return must cross."],
  ["never", "refusal", ["never"], "The bare refusal word; whatever it governs is framed as not returning."],
  ["stop", "refusal", ["stop", "enough"], "The return ordered to halt; repetition is framed as something to end."],
  ["last-time", "refusal", ["for the last time", "the last time"], "A final occurrence announced; the return is framed by its ending."],
  // Named form: the form word standing in the text.
  ["refrain", "named-form", ["refrain"], "The form named in the text; returning lines are framed as a burden."],
  ["chorus", "named-form", ["chorus"], "The form named in the text; the return is framed as the part everyone sings."],
  ["hook", "named-form", ["hook"], "The form named in the text; the return is framed as the part that catches."],
  ["burden", "named-form", ["burden"], "The old name for the returning part, standing in the text as framing."],
  ["verse-again", "named-form", ["another verse", "one more verse", "next verse"], "A further unit of the form announced; succession itself is framed."],
];

export const ANAPHORA_FRAMING_SIGNALS: readonly AnaphoraFramingSignal[] =
  FRAMING_ROWS.map(([id, stance, forms, reading]) => ({
    id,
    name: forms[0] ?? id,
    stance,
    origin: "catalog" as const,
    forms,
    reading,
    counterReading: STANCE_COUNTER[stance],
    provenance: ANAPHORA_CATALOG_PROVENANCE,
  }));

export const ANAPHORA_FRAMING_SIGNAL_IDS: readonly string[] =
  ANAPHORA_FRAMING_SIGNALS.map((signal) => signal.id);

export function getAnaphoraFramingSignal(
  id: string,
): AnaphoraFramingSignal | null {
  return ANAPHORA_FRAMING_SIGNALS.find((signal) => signal.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Word helpers                                                        */
/* ------------------------------------------------------------------ */

/**
 * Function words: articles, pronouns, prepositions, auxiliaries,
 * and conjunctions. An anchor built only from these is light and
 * needs a third unit; a content word is any word outside the list.
 */
export const ANAPHORA_FUNCTION_WORDS: readonly string[] = [
  "a", "an", "the", "and", "or", "but", "nor", "so", "yet", "for",
  "of", "to", "in", "on", "at", "by", "with", "from", "as", "into",
  "over", "under", "through", "after", "before", "between", "about",
  "i", "you", "he", "she", "it", "we", "they", "me", "him", "her",
  "us", "them", "my", "your", "his", "its", "our", "their", "mine",
  "yours", "hers", "ours", "theirs", "this", "that", "these", "those",
  "am", "is", "are", "was", "were", "be", "been", "being", "have",
  "has", "had", "do", "does", "did", "will", "would", "shall",
  "should", "can", "could", "may", "might", "must", "if", "when",
  "while", "than", "then", "there", "here", "not", "no", "yes",
  "all", "any", "some", "what", "who", "whom", "which", "where",
  "why", "how", "oh", "o",
];

const FUNCTION_WORD_SET = new Set(ANAPHORA_FUNCTION_WORDS);

/** Calls and negations kept as epizeuxis though they are function words. */
export const ANAPHORA_KEPT_DOUBLES: readonly string[] = [
  "no", "yes", "oh", "o", "never", "again", "more", "stop", "go",
  "come", "wait", "please", "amen", "hey", "ho", "ha",
];

const KEPT_DOUBLE_SET = new Set(ANAPHORA_KEPT_DOUBLES);

/** Lowercase a word, straighten apostrophes, strip a possessive. */
export function normalizeAnaphoraWord(word: string): string {
  return normalizeMotifWord(word);
}

/** Normalized words of a text: case and punctuation set aside. */
export function normalizeAnaphoraWords(text: string): string[] {
  return normalizeMotifWords(text);
}

/**
 * Candidate base forms for a word, most literal first. Two
 * different surface words read as one root when their candidate
 * bases meet under the guards in the matching code, so "loved"
 * gathers with "love" while a derived kin word stays apart.
 */
export function anaphoraWordBases(word: string): string[] {
  return motifWordBases(normalizeAnaphoraWord(word));
}

/** Whether a normalized word carries content outside the function list. */
export function isAnaphoraContentWord(word: string): boolean {
  const normalized = normalizeAnaphoraWord(word);
  return normalized.length > 0 && !FUNCTION_WORD_SET.has(normalized);
}

/** Whether every word of an anchor is a function word. */
export function isLightAnaphoraAnchor(words: readonly string[]): boolean {
  return words.length > 0 && words.every((word) => !isAnaphoraContentWord(word));
}

/** A name as a signal id: normalized words joined with hyphens. */
export function anaphoraIdForName(name: string): string {
  return normalizeAnaphoraWords(name).join("-");
}

const DERIVED_SUFFIXES: readonly string[] = [
  "ly", "less", "ful", "ness", "ish", "est", "some",
];

/**
 * Whether two different surface words belong to one root family.
 * Inflections gather by shared candidate bases; a derived kin
 * word built by suffix ("heartless" from "heart") does not.
 */
export function anaphoraWordsShareRoot(a: string, b: string): boolean {
  const first = normalizeAnaphoraWord(a);
  const second = normalizeAnaphoraWord(b);
  if (!first || !second || first === second) return false;
  for (const suffix of DERIVED_SUFFIXES) {
    if (first === second + suffix || second === first + suffix) return false;
  }
  const firstBases = new Set(anaphoraWordBases(first));
  return anaphoraWordBases(second).some(
    (base) => base.length >= 3 && firstBases.has(base),
  );
}

/** The shared candidate base of two root-kin words, or null. */
export function anaphoraSharedRoot(a: string, b: string): string | null {
  if (!anaphoraWordsShareRoot(a, b)) return null;
  const firstBases = new Set(anaphoraWordBases(a));
  const shared = anaphoraWordBases(b).filter(
    (base) => base.length >= 3 && firstBases.has(base),
  );
  shared.sort((x, y) => y.length - x.length || (x < y ? -1 : 1));
  return shared[0] ?? null;
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface AnaphoraLineInput {
  text: string;
  /** Speaker/voice label as the writer assigned it. */
  voice?: string;
  /** Section label as written, e.g. "Verse 1", "Refrain". */
  section?: string;
  /**
   * Stanza the line belongs to. When absent, stanza position is
   * inferred from blank lines; when present it is read as supplied.
   */
  stanzaIndex?: number;
}

export interface AdditionalAnaphoraFramingSignal {
  /** The writer's name for the signal, as stated. */
  name: string;
  /** Wordings that carry it. When absent, the name itself is read. */
  forms?: readonly string[];
  /** Stance where the writer states one; default announced-return. */
  stance?: AnaphoraFramingStance;
  /** The writer's reading, where stated. */
  reading?: string;
}

export interface DeclaredAnaphoraInstance {
  /** The writer's name for the declared scheme, as stated. */
  name: string;
  /** Anchor wordings. When absent, the name itself is the one form read. */
  forms?: readonly string[];
  /** The scheme, where the writer states one. */
  schemeId?: AnaphoraSchemeId;
  /** A stated run length, where the writer gives one. */
  expectedRunLength?: number;
}

export interface AnaphoraDepthObjectInput {
  lines: readonly (string | AnaphoraLineInput)[];
  /** Successive units a run needs. Default 2. */
  minRunLength?: number;
  /** Longest anchor phrase read, in words. Default 3. */
  maxAnchorWords?: number;
  /** Intervening words a diacope return may carry. Default 3. */
  diacopeMaxGapWords?: number;
  /**
   * Neighbouring written lines across which framing still reads
   * as standing beside an instance. Default 1.
   */
  framingLineWindow?: number;
  /** Schemes set aside entirely, by catalog id. */
  excludedSchemeIds?: readonly string[];
  /** Framing signals the writer adds at their own wording. */
  additionalFramingSignals?: readonly AdditionalAnaphoraFramingSignal[];
  /** Catalog framing signals set aside, by id. */
  excludedFramingSignalIds?: readonly string[];
  /** Schemes the writer declares, read against the page. */
  declaredInstances?: readonly DeclaredAnaphoraInstance[];
}

/** Lines as an input object, a bare line list, or one text block. */
export type AnaphoraDepthInput =
  | string
  | readonly string[]
  | AnaphoraDepthObjectInput;

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

export interface AnaphoraWrittenLine {
  /** Position among written (non-blank) lines, from 0. */
  writtenIndex: number;
  /** Position among all input lines, blank lines included. */
  lineIndex: number;
  /** The line as written, trimmed. */
  text: string;
  words: readonly string[];
  wordCount: number;
  stanzaIndex: number;
  voice: string | null;
  section: string | null;
  /** A quotation mark stands in the line as written. */
  quoted: boolean;
  /** An exclamation mark or a shouted word stands in the line. */
  emphasised: boolean;
}

/**
 * One clause: a punctuation segment of a written line. Successive
 * schemes read clauses; within-unit schemes read the written line
 * itself, so a comma inside "home, sweet home" does not cut the
 * spaced return in two.
 */
export interface AnaphoraClause {
  clauseIndex: number;
  writtenIndex: number;
  /** Position of the clause inside its written line, from 0. */
  positionInLine: number;
  text: string;
  words: readonly string[];
  wordCount: number;
  /** Word offset of the clause's first word inside its line. */
  wordOffsetInLine: number;
  stanzaIndex: number;
  voice: string | null;
  section: string | null;
}

interface ResolvedOptions {
  minRunLength: number;
  maxAnchorWords: number;
  diacopeMaxGapWords: number;
  framingLineWindow: number;
  excludedSchemeIds: ReadonlySet<string>;
  excludedFramingSignalIds: ReadonlySet<string>;
}

interface ParsedInput {
  lines: readonly AnaphoraWrittenLine[];
  clauses: readonly AnaphoraClause[];
  omittedWrittenLineCount: number;
  omittedWordCount: number;
  stanzaCount: number;
  wordCount: number;
  options: ResolvedOptions;
  framingSignals: readonly AnaphoraFramingSignal[];
  omittedAdditionalSignalCount: number;
  declared: readonly DeclaredAnaphoraInstance[];
  omittedDeclaredCount: number;
  notes: readonly string[];
}

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

function plural(n: number, word: string): string {
  return n === 1 ? word : `${word}s`;
}

function cleanLabel(value: string | undefined): string | null {
  const trimmed = value?.trim();
  return trimmed ? trimmed : null;
}

function uniqueInOrder(values: readonly string[]): string[] {
  return [...new Set(values)];
}

function normalizeInput(input: AnaphoraDepthInput): AnaphoraDepthObjectInput {
  if (typeof input === "string") return { lines: input.split(/\r?\n/) };
  if (Array.isArray(input)) return { lines: input as readonly string[] };
  return input as AnaphoraDepthObjectInput;
}

function resolveOptions(
  input: AnaphoraDepthObjectInput,
  notes: string[],
): ResolvedOptions {
  const whole = (
    supplied: number | undefined,
    fallback: number,
    min: number,
    max: number,
    name: string,
  ): number => {
    if (supplied === undefined) return fallback;
    if (Number.isInteger(supplied) && supplied >= min && supplied <= max) {
      return supplied;
    }
    notes.push(
      `The supplied ${name} (${supplied}) was set aside: it must be a whole number from ${min} to ${max}. The stated default (${fallback}) was read instead.`,
    );
    return fallback;
  };
  const excludedSchemeIds = new Set<string>();
  for (const id of input.excludedSchemeIds ?? []) {
    if (getAnaphoraScheme(id)) excludedSchemeIds.add(id);
    else {
      notes.push(
        `The excluded scheme "${id}" is not in the catalog, so nothing was set aside under that name.`,
      );
    }
  }
  const excludedFramingSignalIds = new Set<string>();
  for (const id of input.excludedFramingSignalIds ?? []) {
    if (getAnaphoraFramingSignal(id)) excludedFramingSignalIds.add(id);
    else {
      notes.push(
        `The excluded framing signal "${id}" is not in the catalog, so nothing was set aside under that name.`,
      );
    }
  }
  return {
    minRunLength: whole(
      input.minRunLength,
      DEFAULT_ANAPHORA_MIN_RUN,
      2,
      10,
      "minimum run length",
    ),
    maxAnchorWords: whole(
      input.maxAnchorWords,
      DEFAULT_ANAPHORA_MAX_ANCHOR_WORDS,
      1,
      6,
      "maximum anchor words",
    ),
    diacopeMaxGapWords: whole(
      input.diacopeMaxGapWords,
      DEFAULT_ANAPHORA_DIACOPE_MAX_GAP,
      1,
      6,
      "diacope maximum gap words",
    ),
    framingLineWindow: whole(
      input.framingLineWindow,
      DEFAULT_ANAPHORA_FRAMING_LINE_WINDOW,
      0,
      5,
      "framing line window",
    ),
    excludedSchemeIds,
    excludedFramingSignalIds,
  };
}

function resolveFramingSignals(
  input: AnaphoraDepthObjectInput,
  options: ResolvedOptions,
  notes: string[],
): { signals: AnaphoraFramingSignal[]; omitted: number } {
  const signals = ANAPHORA_FRAMING_SIGNALS.filter(
    (signal) => !options.excludedFramingSignalIds.has(signal.id),
  );
  const additional = input.additionalFramingSignals ?? [];
  const omitted = Math.max(
    0,
    additional.length - MAX_ADDITIONAL_ANAPHORA_SIGNALS,
  );
  if (omitted > 0) {
    notes.push(
      `${omitted} writer-added framing ${plural(omitted, "signal")} past the first ${MAX_ADDITIONAL_ANAPHORA_SIGNALS} were counted here and left out of the readings.`,
    );
  }
  const seenIds = new Set(signals.map((signal) => signal.id));
  for (const added of additional.slice(0, MAX_ADDITIONAL_ANAPHORA_SIGNALS)) {
    const name = cleanLabel(added.name);
    if (!name) {
      notes.push(
        "A writer-added framing signal with no name was set aside; a name is how the reading refers to it.",
      );
      continue;
    }
    const forms = (added.forms?.length ? added.forms : [name])
      .slice(0, MAX_ANAPHORA_FORMS_PER_LIST)
      .map((form) => normalizeAnaphoraWords(form).join(" "))
      .filter((form) => form.length > 0);
    if (forms.length === 0) {
      notes.push(
        `The writer-added framing signal "${name}" carries no readable wording, so it was set aside.`,
      );
      continue;
    }
    let id = anaphoraIdForName(name) || "writer-signal";
    if (seenIds.has(id)) id = `${id}-writer`;
    let suffix = 2;
    while (seenIds.has(id)) id = `${anaphoraIdForName(name)}-writer-${suffix++}`;
    seenIds.add(id);
    const stance =
      added.stance && ANAPHORA_FRAMING_STANCES.includes(added.stance)
        ? added.stance
        : "announced-return";
    signals.push({
      id,
      name,
      stance,
      origin: "writer-added",
      forms: uniqueInOrder(forms),
      reading:
        cleanLabel(added.reading) ??
        "A framing signal the writer added at their own wording; it stands where its forms stand.",
      counterReading: STANCE_COUNTER[stance],
      provenance: ANAPHORA_CATALOG_PROVENANCE,
    });
  }
  return { signals, omitted };
}

const CLAUSE_SPLIT = /[,;:!?…]+|\.{2,}|[.!?]+|\s+[—–]\s+|[—–]/u;
const SHOUTED_WORD = /\b[\p{Lu}]{2,}\b/u;

function parseInput(input: AnaphoraDepthInput): ParsedInput {
  const objectInput = normalizeInput(input);
  const notes: string[] = [];
  const options = resolveOptions(objectInput, notes);
  const { signals, omitted: omittedAdditionalSignalCount } =
    resolveFramingSignals(objectInput, options, notes);

  const declaredAll = objectInput.declaredInstances ?? [];
  const omittedDeclaredCount = Math.max(
    0,
    declaredAll.length - MAX_DECLARED_ANAPHORA_INSTANCES,
  );
  if (omittedDeclaredCount > 0) {
    notes.push(
      `${omittedDeclaredCount} declared ${plural(omittedDeclaredCount, "instance")} past the first ${MAX_DECLARED_ANAPHORA_INSTANCES} were counted here and left out of the readings.`,
    );
  }
  const declared = declaredAll.slice(0, MAX_DECLARED_ANAPHORA_INSTANCES);

  const rawLines = objectInput.lines.map((line) =>
    typeof line === "string" ? { text: line } : line,
  );
  const lines: AnaphoraWrittenLine[] = [];
  const clauses: AnaphoraClause[] = [];
  let omittedWrittenLineCount = 0;
  let omittedWordCount = 0;
  let inferredStanza = 0;
  let afterBlank = false;
  let sawWritten = false;
  let wordBudget = MAX_ANAPHORA_WORDS;

  rawLines.forEach((raw, lineIndex) => {
    const words = normalizeAnaphoraWords(raw.text);
    if (words.length === 0) {
      afterBlank = true;
      return;
    }
    if (afterBlank && sawWritten) inferredStanza++;
    afterBlank = false;
    sawWritten = true;
    if (lines.length >= MAX_ANAPHORA_LINES || wordBudget <= 0) {
      omittedWrittenLineCount++;
      omittedWordCount += words.length;
      return;
    }
    const keptWords = words.slice(0, wordBudget);
    if (keptWords.length < words.length) {
      omittedWordCount += words.length - keptWords.length;
    }
    wordBudget -= keptWords.length;
    const writtenIndex = lines.length;
    const stanzaIndex = raw.stanzaIndex ?? inferredStanza;
    const voice = cleanLabel(raw.voice);
    const section = cleanLabel(raw.section);
    const text = raw.text.trim();
    lines.push({
      writtenIndex,
      lineIndex,
      text,
      words: keptWords,
      wordCount: keptWords.length,
      stanzaIndex,
      voice,
      section,
      quoted: /["“”«»]/.test(text),
      emphasised: text.includes("!") || SHOUTED_WORD.test(text),
    });
    // Clauses are punctuation segments whose words, in order, are
    // the line's words; offsets are counted in words so a clause
    // can be placed back inside its line exactly.
    let wordOffset = 0;
    let positionInLine = 0;
    for (const segment of text.split(CLAUSE_SPLIT)) {
      const segmentWords = normalizeAnaphoraWords(segment);
      if (segmentWords.length === 0) continue;
      if (wordOffset >= keptWords.length) break;
      const clauseWords = segmentWords.slice(
        0,
        keptWords.length - wordOffset,
      );
      clauses.push({
        clauseIndex: clauses.length,
        writtenIndex,
        positionInLine: positionInLine++,
        text: segment.trim(),
        words: clauseWords,
        wordCount: clauseWords.length,
        wordOffsetInLine: wordOffset,
        stanzaIndex,
        voice,
        section,
      });
      wordOffset += segmentWords.length;
    }
  });

  if (omittedWrittenLineCount > 0) {
    notes.push(
      `${omittedWrittenLineCount} written ${plural(omittedWrittenLineCount, "line")} past the stated reading limits were counted here and left out of the readings, so every figure describes the lines read.`,
    );
  }
  if (omittedWordCount > 0 && omittedWrittenLineCount === 0) {
    notes.push(
      `${omittedWordCount} ${plural(omittedWordCount, "word")} past the stated word limit were counted here and left out of the readings.`,
    );
  }
  return {
    lines,
    clauses,
    omittedWrittenLineCount,
    omittedWordCount,
    stanzaCount: new Set(lines.map((line) => line.stanzaIndex)).size,
    wordCount: lines.reduce((sum, line) => sum + line.wordCount, 0),
    options,
    framingSignals: signals,
    omittedAdditionalSignalCount,
    declared,
    omittedDeclaredCount,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Instances                                                           */
/* ------------------------------------------------------------------ */

export interface AnaphoraHandoverLink {
  fromClauseIndex: number;
  toClauseIndex: number;
  /** The handed-over phrase, normalized. */
  phrase: string;
  phraseWords: readonly string[];
}

export interface AnaphoraInstance {
  schemeId: AnaphoraSchemeId;
  schemeName: string;
  position: AnaphoraAnchorPosition;
  /** The returning words, normalized; for a chain, the first link. */
  anchorText: string;
  anchorWords: readonly string[];
  anchorWordCount: number;
  /** Every anchor word is a function word. */
  lightAnchor: boolean;
  /** Clauses the instance stands in, in order. */
  clauseIndexes: readonly number[];
  /** Written lines the instance stands in, in order, each once. */
  writtenIndexes: readonly number[];
  /**
   * Successive units in the run or chain; for a within-line
   * instance, the occurrences of the returning word or phrase.
   */
  runLength: number;
  occurrenceCount: number;
  /** Units as written: clause texts, or the line for within-unit. */
  unitTexts: readonly string[];
  /** Every unit in the run is the same normalized words. */
  exactRepeat: boolean;
  /** Words that change around the anchor, in first-appearance order. */
  varyingWords: readonly string[];
  /** Handover links, for anadiplosis; empty elsewhere. */
  links: readonly AnaphoraHandoverLink[];
  /** Intervening words, for diacope and ploce; otherwise null. */
  gapWords: number | null;
  /** The two forms, for polyptoton and antimetabole; else empty. */
  forms: readonly string[];
  /** The shared root, for polyptoton; otherwise null. */
  sharedRoot: string | null;
  voices: readonly (string | null)[];
  sections: readonly (string | null)[];
  stanzaIndexes: readonly number[];
  quoted: boolean;
  emphasised: boolean;
  /** The observable arrangement, in plain language. */
  evidence: string;
  /** The plain reading that stands beside the scheme reading. */
  counterReading: string;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
}

interface InstanceDraft {
  schemeId: AnaphoraSchemeId;
  anchorWords: string[];
  /** Anchor as displayed, where it is not the words joined plainly. */
  anchorText?: string;
  clauseIndexes: number[];
  writtenIndexes: number[];
  runLength: number;
  occurrenceCount: number;
  unitTexts: string[];
  varyingWords: string[];
  links?: AnaphoraHandoverLink[];
  gapWords?: number | null;
  forms?: string[];
  sharedRoot?: string | null;
  evidence: string;
}

function commonPrefixWords(
  units: readonly (readonly string[])[],
  maxWords: number,
): string[] {
  if (units.length === 0) return [];
  const limit = Math.min(
    maxWords,
    ...units.map((words) => words.length),
  );
  const prefix: string[] = [];
  for (let i = 0; i < limit; i++) {
    const word = units[0][i];
    if (units.every((words) => words[i] === word)) prefix.push(word);
    else break;
  }
  return prefix;
}

function commonSuffixWords(
  units: readonly (readonly string[])[],
  maxWords: number,
): string[] {
  if (units.length === 0) return [];
  const limit = Math.min(
    maxWords,
    ...units.map((words) => words.length),
  );
  const suffix: string[] = [];
  for (let i = 1; i <= limit; i++) {
    const word = units[0][units[0].length - i];
    if (units.every((words) => words[words.length - i] === word)) {
      suffix.unshift(word);
    } else break;
  }
  return suffix;
}

function varyingAround(
  units: readonly (readonly string[])[],
  anchorWords: readonly string[],
  side: "opening" | "ending" | "both" | "none",
): string[] {
  const seen: string[] = [];
  for (const words of units) {
    const start = side === "opening" || side === "both" ? anchorWords.length : 0;
    const end =
      side === "ending" || side === "both"
        ? words.length - anchorWords.length
        : words.length;
    for (const word of words.slice(start, Math.max(start, end))) {
      if (!seen.includes(word)) seen.push(word);
    }
  }
  return seen;
}

function labelValues(
  values: readonly (string | null)[],
): (string | null)[] {
  const seen: (string | null)[] = [];
  for (const value of values) if (!seen.includes(value)) seen.push(value);
  return seen;
}

interface Core {
  parsed: ParsedInput;
  instances: readonly AnaphoraInstance[];
  /** Light-anchor runs set aside for want of a third unit. */
  suppressedLightRunCount: number;
  /** Bare function-word doubles set aside in epizeuxis. */
  suppressedDoubleCount: number;
  mirrorPairChecks: number;
  mirrorPairLimitReached: boolean;
  framingOccurrences: readonly AnaphoraFramingOccurrence[];
}

function buildCore(parsed: ParsedInput): Core {
  const { clauses, lines, options } = parsed;
  const excluded = options.excludedSchemeIds;
  const drafts: InstanceDraft[] = [];
  let suppressedLightRunCount = 0;
  let suppressedDoubleCount = 0;
  let mirrorPairChecks = 0;
  let mirrorPairLimitReached = false;

  const clauseRunDraft = (
    schemeId: AnaphoraSchemeId,
    run: readonly AnaphoraClause[],
    anchorWords: string[],
    evidence: string,
    varyingSide: "opening" | "ending" | "both" | "none",
    extra: Partial<InstanceDraft> = {},
  ): InstanceDraft => ({
    schemeId,
    anchorWords,
    clauseIndexes: run.map((clause) => clause.clauseIndex),
    writtenIndexes: uniqueInOrder(
      run.map((clause) => String(clause.writtenIndex)),
    ).map(Number),
    runLength: run.length,
    occurrenceCount: run.length,
    unitTexts: run.map((clause) => clause.text),
    varyingWords: varyingAround(
      run.map((clause) => clause.words),
      anchorWords,
      varyingSide,
    ),
    evidence,
    ...extra,
  });

  /** Maximal successive runs of clauses sharing a non-null key. */
  const successiveRuns = (
    keyOf: (clause: AnaphoraClause) => string | null,
  ): AnaphoraClause[][] => {
    const runs: AnaphoraClause[][] = [];
    let current: AnaphoraClause[] = [];
    let currentKey: string | null = null;
    const flush = () => {
      if (current.length >= options.minRunLength) runs.push(current);
      current = [];
      currentKey = null;
    };
    for (const clause of clauses) {
      const key = keyOf(clause);
      if (key !== null && key === currentKey) current.push(clause);
      else {
        flush();
        if (key !== null) {
          current = [clause];
          currentKey = key;
        }
      }
    }
    flush();
    return runs;
  };

  /* Anaphora and epistrophe: successive openings and landings. */
  if (!excluded.has("anaphora")) {
    for (const run of successiveRuns((clause) =>
      clause.wordCount >= 2 ? clause.words[0] : null,
    )) {
      const anchor = commonPrefixWords(
        run.map((clause) => clause.words),
        options.maxAnchorWords,
      );
      if (isLightAnaphoraAnchor(anchor) && run.length < 3) {
        suppressedLightRunCount++;
        continue;
      }
      drafts.push(
        clauseRunDraft(
          "anaphora",
          run,
          anchor,
          `${run.length} successive clauses open on "${anchor.join(" ")}" while their endings change or hold as written.`,
          "opening",
        ),
      );
    }
  }
  if (!excluded.has("epistrophe")) {
    for (const run of successiveRuns((clause) =>
      clause.wordCount >= 2 ? clause.words[clause.wordCount - 1] : null,
    )) {
      const anchor = commonSuffixWords(
        run.map((clause) => clause.words),
        options.maxAnchorWords,
      );
      if (isLightAnaphoraAnchor(anchor) && run.length < 3) {
        suppressedLightRunCount++;
        continue;
      }
      drafts.push(
        clauseRunDraft(
          "epistrophe",
          run,
          anchor,
          `${run.length} successive clauses land on "${anchor.join(" ")}" while their openings change or hold as written.`,
          "ending",
        ),
      );
    }
  }

  /* Symploce: both ends held, the middle changing somewhere. */
  if (!excluded.has("symploce")) {
    for (const run of successiveRuns((clause) =>
      clause.wordCount >= 3 &&
      clause.words[0] !== clause.words[clause.wordCount - 1]
        ? `${clause.words[0]}${clause.words[clause.wordCount - 1]}`
        : null,
    )) {
      const middles = run.map((clause) =>
        clause.words.slice(1, -1).join(" "),
      );
      if (new Set(middles).size < 2) continue;
      const minLength = Math.min(...run.map((clause) => clause.wordCount));
      const prefix = commonPrefixWords(
        run.map((clause) => clause.words),
        options.maxAnchorWords,
      );
      let suffix = commonSuffixWords(
        run.map((clause) => clause.words),
        options.maxAnchorWords,
      );
      while (prefix.length + suffix.length >= minLength && suffix.length > 1) {
        suffix = suffix.slice(1);
      }
      while (prefix.length + suffix.length >= minLength && prefix.length > 1) {
        prefix.pop();
      }
      const anchor = [...prefix, ...suffix];
      if (isLightAnaphoraAnchor(anchor) && run.length < 3) {
        suppressedLightRunCount++;
        continue;
      }
      const draft = clauseRunDraft(
        "symploce",
        run,
        anchor,
        `${run.length} successive clauses open on "${prefix.join(" ")}" and land on "${suffix.join(" ")}" with the middle changing.`,
        "none",
      );
      draft.anchorText = `${prefix.join(" ")} … ${suffix.join(" ")}`;
      draft.varyingWords = varyingAround(
        run.map((clause) => clause.words.slice(prefix.length, clause.wordCount - suffix.length)),
        [],
        "none",
      );
      drafts.push(draft);
    }
  }

  /* Mesodiplosis and conduplicatio: a content word held or moving. */
  type PositionKind = "opening" | "interior" | "ending";
  const positionKinds = (
    clause: AnaphoraClause,
    word: string,
  ): Set<PositionKind> => {
    const kinds = new Set<PositionKind>();
    clause.words.forEach((candidate, index) => {
      if (candidate !== word) return;
      if (index === 0) kinds.add("opening");
      else if (index === clause.wordCount - 1) kinds.add("ending");
      else kinds.add("interior");
    });
    return kinds;
  };
  const contentWordsByClause = clauses.map((clause) =>
    clause.wordCount >= 2
      ? uniqueInOrder(clause.words.filter(isAnaphoraContentWord))
      : [],
  );
  if (!excluded.has("mesodiplosis") || !excluded.has("conduplicatio")) {
    const clausesByWord = new Map<string, number[]>();
    contentWordsByClause.forEach((words, clauseIndex) => {
      for (const word of words) {
        const list = clausesByWord.get(word);
        if (list) list.push(clauseIndex);
        else clausesByWord.set(word, [clauseIndex]);
      }
    });
    for (const [word, clauseIndexes] of clausesByWord) {
      // Maximal chains of successive clauses carrying the word,
      // split wherever the scheme's adjacency rule stops holding.
      const chains = (
        adjacent: (prev: AnaphoraClause, next: AnaphoraClause) => boolean,
      ): AnaphoraClause[][] => {
        const result: AnaphoraClause[][] = [];
        let current: AnaphoraClause[] = [];
        for (const clauseIndex of clauseIndexes) {
          const clause = clauses[clauseIndex];
          const prev = current[current.length - 1];
          if (
            prev &&
            clause.clauseIndex === prev.clauseIndex + 1 &&
            adjacent(prev, clause)
          ) {
            current.push(clause);
          } else {
            if (current.length >= options.minRunLength) result.push(current);
            current = [clause];
          }
        }
        if (current.length >= options.minRunLength) result.push(current);
        return result;
      };
      if (!excluded.has("mesodiplosis")) {
        for (const run of chains(
          (prev, next) =>
            positionKinds(prev, word).has("interior") &&
            positionKinds(next, word).has("interior"),
        )) {
          // A chain seeded by a clause where the word is not
          // interior can still grow; trim to the interior run.
          const interiorRun = run.filter((clause) =>
            positionKinds(clause, word).has("interior"),
          );
          const successive =
            interiorRun.length === run.length ||
            interiorRun.every(
              (clause, i) =>
                i === 0 ||
                clause.clauseIndex === interiorRun[i - 1].clauseIndex + 1,
            );
          if (!successive || interiorRun.length < options.minRunLength) {
            continue;
          }
          drafts.push(
            clauseRunDraft(
              "mesodiplosis",
              interiorRun,
              [word],
              `${interiorRun.length} successive clauses hold "${word}" in their interior while both ends change or hold as written.`,
              "none",
            ),
          );
        }
      }
      if (!excluded.has("conduplicatio")) {
        for (const run of chains((prev, next) => {
          for (const from of positionKinds(prev, word)) {
            for (const to of positionKinds(next, word)) {
              if (from !== to && !(from === "ending" && to === "opening")) {
                return true;
              }
            }
          }
          return false;
        })) {
          drafts.push(
            clauseRunDraft(
              "conduplicatio",
              run,
              [word],
              `"${word}" returns across ${run.length} successive clauses at a changed position, carried from clause to clause.`,
              "none",
            ),
          );
        }
      }
    }
  }

  /* Anadiplosis: the ending phrase handed to the next opening. */
  if (!excluded.has("anadiplosis")) {
    const links: AnaphoraHandoverLink[] = [];
    for (let i = 0; i + 1 < clauses.length; i++) {
      const prev = clauses[i];
      const next = clauses[i + 1];
      const maxK = Math.min(
        options.maxAnchorWords,
        prev.wordCount - 1,
        next.wordCount - 1,
      );
      for (let k = maxK; k >= 1; k--) {
        const ending = prev.words.slice(prev.wordCount - k);
        const opening = next.words.slice(0, k);
        if (
          ending.join(" ") === opening.join(" ") &&
          ending.some(isAnaphoraContentWord)
        ) {
          links.push({
            fromClauseIndex: prev.clauseIndex,
            toClauseIndex: next.clauseIndex,
            phrase: ending.join(" "),
            phraseWords: ending,
          });
          break;
        }
      }
    }
    let chain: AnaphoraHandoverLink[] = [];
    const flushChain = () => {
      if (chain.length === 0) return;
      const run = [
        clauses[chain[0].fromClauseIndex],
        ...chain.map((link) => clauses[link.toClauseIndex]),
      ];
      const draft = clauseRunDraft(
        "anadiplosis",
        run,
        [...chain[0].phraseWords],
        chain.length === 1
          ? `A clause ends on "${chain[0].phrase}" and the next clause opens with it, handing the thought over.`
          : `${chain.length} handovers chain ${run.length} clauses: ${chain.map((link) => `"${link.phrase}"`).join(", ")}.`,
        "none",
        { links: chain },
      );
      draft.occurrenceCount = chain.length;
      drafts.push(draft);
      chain = [];
    };
    for (const link of links) {
      const prev = chain[chain.length - 1];
      if (prev && link.fromClauseIndex !== prev.toClauseIndex) flushChain();
      chain.push(link);
    }
    flushChain();
  }

  /* Epanalepsis: the clause ends where it began. */
  if (!excluded.has("epanalepsis")) {
    for (const clause of clauses) {
      if (clause.wordCount < 3) continue;
      const maxK = Math.min(
        options.maxAnchorWords,
        Math.floor((clause.wordCount - 1) / 2),
      );
      for (let k = maxK; k >= 1; k--) {
        const opening = clause.words.slice(0, k);
        const ending = clause.words.slice(clause.wordCount - k);
        if (
          opening.join(" ") === ending.join(" ") &&
          opening.some(isAnaphoraContentWord)
        ) {
          drafts.push(
            clauseRunDraft(
              "epanalepsis",
              [clause],
              opening,
              `The clause opens and ends on "${opening.join(" ")}", closing its own circle.`,
              "both",
              { runLength: 1, occurrenceCount: 2 },
            ),
          );
          break;
        }
      }
    }
  }

  /* Antimetabole: two content words reversed across clauses. */
  if (!excluded.has("antimetabole")) {
    outer: for (let i = 0; i + 1 < clauses.length; i++) {
      const prev = clauses[i];
      const next = clauses[i + 1];
      const firstIn = (clause: AnaphoraClause) => {
        const positions = new Map<string, number>();
        clause.words.forEach((word, index) => {
          if (isAnaphoraContentWord(word) && !positions.has(word)) {
            positions.set(word, index);
          }
        });
        return positions;
      };
      const prevPositions = firstIn(prev);
      const nextPositions = firstIn(next);
      const shared = [...prevPositions.keys()]
        .filter((word) => nextPositions.has(word))
        .sort(
          (a, b) => (prevPositions.get(a) ?? 0) - (prevPositions.get(b) ?? 0),
        );
      for (let a = 0; a < shared.length; a++) {
        for (let b = a + 1; b < shared.length; b++) {
          if (mirrorPairChecks >= MAX_ANAPHORA_MIRROR_PAIR_CHECKS) {
            mirrorPairLimitReached = true;
            break outer;
          }
          mirrorPairChecks++;
          const first = shared[a];
          const second = shared[b];
          if (
            (nextPositions.get(second) ?? 0) <
            (nextPositions.get(first) ?? 0)
          ) {
            drafts.push(
              clauseRunDraft(
                "antimetabole",
                [prev, next],
                [first, second],
                `"${first}" and "${second}" stand in that order, then return reversed as "${second}" and "${first}" in the successive clause.`,
                "none",
                { forms: [first, second] },
              ),
            );
          }
        }
      }
    }
  }

  /* Within-line repetition: epizeuxis, diacope, ploce, polyptoton. */
  const clausesOfLine = new Map<number, AnaphoraClause[]>();
  for (const clause of clauses) {
    const list = clausesOfLine.get(clause.writtenIndex);
    if (list) list.push(clause);
    else clausesOfLine.set(clause.writtenIndex, [clause]);
  }
  const clauseIndexesForPositions = (
    line: AnaphoraWrittenLine,
    positions: readonly number[],
  ): number[] =>
    (clausesOfLine.get(line.writtenIndex) ?? [])
      .filter((clause) =>
        positions.some(
          (position) =>
            position >= clause.wordOffsetInLine &&
            position < clause.wordOffsetInLine + clause.wordCount,
        ),
      )
      .map((clause) => clause.clauseIndex);

  for (const line of lines) {
    const words = line.words;
    if (!excluded.has("epizeuxis")) {
      let i = 0;
      while (i < words.length) {
        // A two-word phrase repeated back to back stands first,
        // so its words are not also counted as single doubles.
        if (
          i + 3 < words.length &&
          words[i] !== words[i + 1] &&
          words[i] === words[i + 2] &&
          words[i + 1] === words[i + 3] &&
          (isAnaphoraContentWord(words[i]) ||
            isAnaphoraContentWord(words[i + 1]))
        ) {
          let repetitions = 2;
          while (
            i + repetitions * 2 + 1 < words.length &&
            words[i + repetitions * 2] === words[i] &&
            words[i + repetitions * 2 + 1] === words[i + 1]
          ) {
            repetitions++;
          }
          const positions = Array.from(
            { length: repetitions * 2 },
            (_, offset) => i + offset,
          );
          drafts.push({
            schemeId: "epizeuxis",
            anchorWords: [words[i], words[i + 1]],
            clauseIndexes: clauseIndexesForPositions(line, positions),
            writtenIndexes: [line.writtenIndex],
            runLength: repetitions,
            occurrenceCount: repetitions,
            unitTexts: [line.text],
            varyingWords: [],
            evidence: `The phrase "${words[i]} ${words[i + 1]}" repeats immediately ${repetitions} times in the line.`,
          });
          i += repetitions * 2;
          continue;
        }
        if (i + 1 < words.length && words[i] === words[i + 1]) {
          let end = i + 1;
          while (end + 1 < words.length && words[end + 1] === words[i]) end++;
          const repetitions = end - i + 1;
          if (
            isAnaphoraContentWord(words[i]) ||
            KEPT_DOUBLE_SET.has(words[i])
          ) {
            const positions = Array.from(
              { length: repetitions },
              (_, offset) => i + offset,
            );
            drafts.push({
              schemeId: "epizeuxis",
              anchorWords: [words[i]],
              clauseIndexes: clauseIndexesForPositions(line, positions),
              writtenIndexes: [line.writtenIndex],
              runLength: repetitions,
              occurrenceCount: repetitions,
              unitTexts: [line.text],
              varyingWords: [],
              evidence: `"${words[i]}" repeats immediately ${repetitions} times in the line.`,
            });
          } else {
            suppressedDoubleCount++;
          }
          i = end + 1;
          continue;
        }
        i++;
      }
    }

    if (!excluded.has("diacope") || !excluded.has("ploce")) {
      const positionsByWord = new Map<string, number[]>();
      words.forEach((word, index) => {
        if (!isAnaphoraContentWord(word)) return;
        const list = positionsByWord.get(word);
        if (list) list.push(index);
        else positionsByWord.set(word, [index]);
      });
      for (const [word, positions] of positionsByWord) {
        for (let p = 0; p + 1 < positions.length; p++) {
          const gap = positions[p + 1] - positions[p] - 1;
          if (gap < 1) continue;
          const schemeId: AnaphoraSchemeId =
            gap <= options.diacopeMaxGapWords ? "diacope" : "ploce";
          if (excluded.has(schemeId)) continue;
          drafts.push({
            schemeId,
            anchorWords: [word],
            clauseIndexes: clauseIndexesForPositions(line, [
              positions[p],
              positions[p + 1],
            ]),
            writtenIndexes: [line.writtenIndex],
            runLength: 2,
            occurrenceCount: 2,
            unitTexts: [line.text],
            varyingWords: words.slice(positions[p] + 1, positions[p + 1]),
            gapWords: gap,
            evidence:
              schemeId === "diacope"
                ? `"${word}" returns after ${gap} intervening ${plural(gap, "word")} in the line.`
                : `"${word}" returns after ${gap} intervening words in the line, past the stated diacope distance of ${options.diacopeMaxGapWords}.`,
          });
        }
      }
    }

    if (!excluded.has("polyptoton")) {
      const seenPairs = new Set<string>();
      for (let i = 0; i < words.length; i++) {
        if (!isAnaphoraContentWord(words[i])) continue;
        const limit = Math.min(
          words.length - 1,
          i + ANAPHORA_POLYPTOTON_WINDOW_WORDS,
        );
        for (let j = i + 1; j <= limit; j++) {
          if (!isAnaphoraContentWord(words[j])) continue;
          const root = anaphoraSharedRoot(words[i], words[j]);
          if (!root) continue;
          const pairKey = `${words[i]}${words[j]}${root}`;
          if (seenPairs.has(pairKey)) continue;
          seenPairs.add(pairKey);
          drafts.push({
            schemeId: "polyptoton",
            anchorWords: [root],
            clauseIndexes: clauseIndexesForPositions(line, [i, j]),
            writtenIndexes: [line.writtenIndex],
            runLength: 2,
            occurrenceCount: 2,
            unitTexts: [line.text],
            varyingWords: words.slice(i + 1, j),
            forms: [words[i], words[j]],
            sharedRoot: root,
            evidence: `"${words[i]}" and "${words[j]}" stand ${j - i} ${plural(j - i, "word")} apart in the line, one root in changed forms.`,
          });
        }
      }
    }
  }

  /* Polyptoton across successive clauses in different lines. */
  if (!excluded.has("polyptoton")) {
    for (let i = 0; i + 1 < clauses.length; i++) {
      const prev = clauses[i];
      const next = clauses[i + 1];
      if (prev.writtenIndex === next.writtenIndex) continue;
      const nextFormsByBase = new Map<string, string[]>();
      for (const word of uniqueInOrder(
        next.words.filter(isAnaphoraContentWord),
      )) {
        for (const base of anaphoraWordBases(word)) {
          if (base.length < 3) continue;
          const list = nextFormsByBase.get(base);
          if (list) list.push(word);
          else nextFormsByBase.set(base, [word]);
        }
      }
      const seenPairs = new Set<string>();
      for (const word of uniqueInOrder(
        prev.words.filter(isAnaphoraContentWord),
      )) {
        for (const base of anaphoraWordBases(word)) {
          for (const other of nextFormsByBase.get(base) ?? []) {
            const root = anaphoraSharedRoot(word, other);
            if (!root) continue;
            const pairKey = `${word}${other}${root}`;
            if (seenPairs.has(pairKey)) continue;
            seenPairs.add(pairKey);
            drafts.push(
              clauseRunDraft(
                "polyptoton",
                [prev, next],
                [root],
                `"${word}" in one clause and "${other}" in the successive clause are one root in changed forms.`,
                "none",
                { forms: [word, other], sharedRoot: root },
              ),
            );
          }
        }
      }
    }
  }

  const schemeOrder = new Map(
    ANAPHORA_SCHEME_IDS.map((id, index) => [id, index]),
  );
  const instances: AnaphoraInstance[] = drafts
    .map((draft) => {
      const schemeEntry = getAnaphoraScheme(draft.schemeId);
      const instanceLines = draft.writtenIndexes
        .map((index) => lines[index])
        .filter((line): line is AnaphoraWrittenLine => Boolean(line));
      const anchorText = draft.anchorText ?? draft.anchorWords.join(" ");
      return {
        schemeId: draft.schemeId,
        schemeName: schemeEntry?.name ?? draft.schemeId,
        position: schemeEntry?.position ?? "within",
        anchorText,
        anchorWords: draft.anchorWords,
        anchorWordCount: draft.anchorWords.length,
        lightAnchor: isLightAnaphoraAnchor(draft.anchorWords),
        clauseIndexes: draft.clauseIndexes,
        writtenIndexes: draft.writtenIndexes,
        runLength: draft.runLength,
        occurrenceCount: draft.occurrenceCount,
        unitTexts: draft.unitTexts,
        exactRepeat:
          draft.unitTexts.length > 1 &&
          new Set(
            draft.unitTexts.map((text) =>
              normalizeAnaphoraWords(text).join(" "),
            ),
          ).size === 1,
        varyingWords: draft.varyingWords,
        links: draft.links ?? [],
        gapWords: draft.gapWords ?? null,
        forms: draft.forms ?? [],
        sharedRoot: draft.sharedRoot ?? null,
        voices: labelValues(instanceLines.map((line) => line.voice)),
        sections: labelValues(instanceLines.map((line) => line.section)),
        stanzaIndexes: uniqueInOrder(
          instanceLines.map((line) => String(line.stanzaIndex)),
        ).map(Number),
        quoted: instanceLines.some((line) => line.quoted),
        emphasised: instanceLines.some((line) => line.emphasised),
        evidence: draft.evidence,
        counterReading: schemeEntry?.counterReading ?? "",
        firstWrittenIndex: draft.writtenIndexes[0] ?? 0,
        lastWrittenIndex:
          draft.writtenIndexes[draft.writtenIndexes.length - 1] ?? 0,
      };
    })
    .sort(
      (a, b) =>
        a.firstWrittenIndex - b.firstWrittenIndex ||
        (schemeOrder.get(a.schemeId) ?? 0) -
          (schemeOrder.get(b.schemeId) ?? 0) ||
        (a.clauseIndexes[0] ?? 0) - (b.clauseIndexes[0] ?? 0) ||
        (a.anchorText < b.anchorText ? -1 : a.anchorText > b.anchorText ? 1 : 0),
    );

  return {
    parsed,
    instances,
    suppressedLightRunCount,
    suppressedDoubleCount,
    mirrorPairChecks,
    mirrorPairLimitReached,
    framingOccurrences: buildFramingOccurrences(parsed, instances),
  };
}

/* ------------------------------------------------------------------ */
/* Framing occurrences                                                 */
/* ------------------------------------------------------------------ */

export interface AnaphoraFramingOccurrence {
  signalId: string;
  name: string;
  stance: AnaphoraFramingStance;
  origin: AnaphoraSignalOrigin;
  /** The form as catalogued or added, normalized. */
  form: string;
  /** The wording as it stands in the line, normalized. */
  displayForm: string;
  writtenIndex: number;
  lineIndex: number;
  /** Word position of the match inside its line, from 0. */
  wordIndex: number;
  wordCount: number;
  text: string;
  voice: string | null;
  section: string | null;
  stanzaIndex: number;
  /** A negation stands within three words before the match. */
  negated: boolean;
  quoted: boolean;
  emphasised: boolean;
  /** A scheme instance stands inside the stated line window. */
  nearInstance: boolean;
  /** Schemes standing inside the window, in catalog order. */
  nearSchemeIds: readonly AnaphoraSchemeId[];
  reading: string;
  counterReading: string;
}

const NEGATION_WORDS = new Set([
  "not", "no", "never", "cannot", "can't", "couldn't", "don't",
  "doesn't", "didn't", "won't", "isn't", "aren't", "wasn't",
  "weren't", "ain't",
]);

function framingWordMatches(formWord: string, word: string): boolean {
  if (formWord === word) return true;
  if (formWord.length < 3 || word.length < 3) return false;
  return anaphoraWordsShareRoot(formWord, word);
}

function buildFramingOccurrences(
  parsed: ParsedInput,
  instances: readonly AnaphoraInstance[],
): AnaphoraFramingOccurrence[] {
  const { lines, framingSignals, options } = parsed;
  const occurrences: AnaphoraFramingOccurrence[] = [];
  const signalOrder = new Map(
    framingSignals.map((signal, index) => [signal.id, index]),
  );
  // Schemes standing inside the window of each written line,
  // marked once per instance rather than searched per occurrence.
  const schemesNearLine = new Map<number, Set<AnaphoraSchemeId>>();
  for (const instance of instances) {
    for (const index of instance.writtenIndexes) {
      for (
        let near = index - options.framingLineWindow;
        near <= index + options.framingLineWindow;
        near++
      ) {
        const set = schemesNearLine.get(near);
        if (set) set.add(instance.schemeId);
        else schemesNearLine.set(near, new Set([instance.schemeId]));
      }
    }
  }

  for (const line of lines) {
    interface Match {
      signal: AnaphoraFramingSignal;
      form: string;
      start: number;
      length: number;
    }
    const matches: Match[] = [];
    for (const signal of framingSignals) {
      for (const form of signal.forms) {
        const formWords = normalizeAnaphoraWords(form);
        if (formWords.length === 0 || formWords.length > line.wordCount) {
          continue;
        }
        for (let start = 0; start + formWords.length <= line.wordCount; start++) {
          const stands = formWords.every((formWord, offset) =>
            framingWordMatches(formWord, line.words[start + offset]),
          );
          if (stands) {
            matches.push({ signal, form, start, length: formWords.length });
          }
        }
      }
    }
    // Where signals overlap, the longer wording stands and the
    // shorter is not counted twice: "never again" over "again".
    matches.sort(
      (a, b) =>
        b.length - a.length ||
        a.start - b.start ||
        (signalOrder.get(a.signal.id) ?? 0) -
          (signalOrder.get(b.signal.id) ?? 0),
    );
    const taken = new Array<boolean>(line.wordCount).fill(false);
    const accepted: Match[] = [];
    for (const match of matches) {
      let overlaps = false;
      for (let i = match.start; i < match.start + match.length; i++) {
        if (taken[i]) overlaps = true;
      }
      if (overlaps) continue;
      for (let i = match.start; i < match.start + match.length; i++) {
        taken[i] = true;
      }
      accepted.push(match);
    }
    accepted.sort((a, b) => a.start - b.start);
    for (const match of accepted) {
      const formWords = normalizeAnaphoraWords(match.form);
      const negated = line.words
        .slice(Math.max(0, match.start - 3), match.start)
        .some((word) => NEGATION_WORDS.has(word));
      const nearSet = schemesNearLine.get(line.writtenIndex);
      const nearSchemeIds = ANAPHORA_SCHEME_IDS.filter((schemeId) =>
        nearSet?.has(schemeId),
      );
      occurrences.push({
        signalId: match.signal.id,
        name: match.signal.name,
        stance: match.signal.stance,
        origin: match.signal.origin,
        form: formWords.join(" "),
        displayForm: line.words
          .slice(match.start, match.start + match.length)
          .join(" "),
        writtenIndex: line.writtenIndex,
        lineIndex: line.lineIndex,
        wordIndex: match.start,
        wordCount: match.length,
        text: line.text,
        voice: line.voice,
        section: line.section,
        stanzaIndex: line.stanzaIndex,
        negated,
        quoted: line.quoted,
        emphasised: line.emphasised,
        nearInstance: nearSchemeIds.length > 0,
        nearSchemeIds,
        reading: match.signal.reading,
        counterReading: match.signal.counterReading,
      });
    }
  }
  return occurrences;
}

/* ------------------------------------------------------------------ */
/* Shared result helpers                                               */
/* ------------------------------------------------------------------ */

export interface AnaphoraSchemeCount {
  schemeId: AnaphoraSchemeId;
  schemeName: string;
  instanceCount: number;
  /** Written lines the scheme's instances stand in, each once. */
  lineCount: number;
  longestRun: number;
  firstWrittenIndex: number | null;
  lastWrittenIndex: number | null;
}

function schemeCounts(
  instances: readonly AnaphoraInstance[],
): AnaphoraSchemeCount[] {
  return ANAPHORA_SCHEMES.flatMap((entry) => {
    const own = instances.filter(
      (instance) => instance.schemeId === entry.id,
    );
    if (own.length === 0) return [];
    return [
      {
        schemeId: entry.id,
        schemeName: entry.name,
        instanceCount: own.length,
        lineCount: new Set(own.flatMap((i) => i.writtenIndexes)).size,
        longestRun: Math.max(...own.map((i) => i.runLength)),
        firstWrittenIndex: Math.min(...own.map((i) => i.firstWrittenIndex)),
        lastWrittenIndex: Math.max(...own.map((i) => i.lastWrittenIndex)),
      },
    ];
  }).sort(
    (a, b) =>
      b.instanceCount - a.instanceCount ||
      (a.firstWrittenIndex ?? 0) - (b.firstWrittenIndex ?? 0),
  );
}

export interface AnaphoraLabelCount {
  /** Label as written; null gathers the unlabelled lines. */
  label: string | null;
  count: number;
}

function labelCounts(
  labels: readonly (string | null)[],
): AnaphoraLabelCount[] {
  const counts = new Map<string, number>();
  let unlabelled = 0;
  for (const label of labels) {
    if (label === null) unlabelled++;
    else counts.set(label, (counts.get(label) ?? 0) + 1);
  }
  const rows = [...counts.entries()].map(([label, count]) => ({
    label: label as string | null,
    count,
  }));
  if (unlabelled > 0) rows.push({ label: null, count: unlabelled });
  return rows;
}

function baseNotes(core: Core): string[] {
  const notes = [...core.parsed.notes];
  if (core.suppressedLightRunCount > 0) {
    notes.push(
      `${core.suppressedLightRunCount} successive ${plural(core.suppressedLightRunCount, "run")} opening or landing only on function words were set aside for want of a third unit; a light anchor needs three units before it reads as a scheme here.`,
    );
  }
  if (core.suppressedDoubleCount > 0) {
    notes.push(
      `${core.suppressedDoubleCount} bare function-word ${plural(core.suppressedDoubleCount, "double")} were set aside in the epizeuxis reading; calls and negations are kept.`,
    );
  }
  if (core.mirrorPairLimitReached) {
    notes.push(
      `Reversed-pair checks reached the stated cap of ${MAX_ANAPHORA_MIRROR_PAIR_CHECKS}, so antimetabole mirrors are read from the pairs checked so far; the other schemes are complete.`,
    );
  }
  return notes;
}

/* ------------------------------------------------------------------ */
/* 1. Scheme inventory                                                 */
/* ------------------------------------------------------------------ */

export interface AnaphoraInventoryResult {
  writtenLineCount: number;
  omittedWrittenLineCount: number;
  clauseCount: number;
  stanzaCount: number;
  wordCount: number;
  instances: readonly AnaphoraInstance[];
  instanceCount: number;
  omittedInstanceCount: number;
  presentSchemeIds: readonly AnaphoraSchemeId[];
  presentSchemeCount: number;
  schemeCounts: readonly AnaphoraSchemeCount[];
  /** Written lines carrying at least one instance. */
  schemeLineCount: number;
  /** Share of written lines carrying an instance, 0–1. */
  schemeLineShare: number;
  plainLineCount: number;
  longestRun: number;
  /** Anchors at that run length, in instance order. */
  longestRunAnchors: readonly string[];
  exactRepeatInstanceCount: number;
  lightAnchorInstanceCount: number;
  suppressedLightRunCount: number;
  suppressedDoubleCount: number;
  excludedSchemeIds: readonly string[];
  minRunLength: number;
  maxAnchorWords: number;
  notes: readonly string[];
}

function inventoryFromCore(core: Core): AnaphoraInventoryResult {
  const { parsed, instances } = core;
  const counts = schemeCounts(instances);
  const schemeLines = new Set(instances.flatMap((i) => i.writtenIndexes));
  const longestRun =
    instances.length > 0
      ? Math.max(...instances.map((i) => i.runLength))
      : 0;
  const notes = baseNotes(core);
  if (parsed.lines.length === 0) {
    notes.push(
      "No written lines yet, so there are no schemes to read. Schemes appear as soon as words return in an arrangement the catalog knows.",
    );
  } else if (instances.length === 0) {
    notes.push(
      "No catalogued scheme stands in the written lines at the stated minimums. A piece without a repetition scheme is an ordinary shape; a scheme carried by synonym, pronoun, or syntax alone would not show here.",
    );
  } else {
    notes.push(
      "Instances are arrangements of exact normalized words over clauses, or over the written line for within-unit schemes. An arrangement is not proof of intent, and each scheme's counter-reading stands beside its instances.",
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    omittedWrittenLineCount: parsed.omittedWrittenLineCount,
    clauseCount: parsed.clauses.length,
    stanzaCount: parsed.stanzaCount,
    wordCount: parsed.wordCount,
    instances: instances.slice(0, MAX_ANAPHORA_INSTANCES_LISTED),
    instanceCount: instances.length,
    omittedInstanceCount: Math.max(
      0,
      instances.length - MAX_ANAPHORA_INSTANCES_LISTED,
    ),
    presentSchemeIds: ANAPHORA_SCHEME_IDS.filter((id) =>
      counts.some((row) => row.schemeId === id),
    ),
    presentSchemeCount: counts.length,
    schemeCounts: counts,
    schemeLineCount: schemeLines.size,
    schemeLineShare:
      parsed.lines.length > 0
        ? round4(schemeLines.size / parsed.lines.length)
        : 0,
    plainLineCount: parsed.lines.length - schemeLines.size,
    longestRun,
    longestRunAnchors: instances
      .filter((i) => i.runLength === longestRun)
      .map((i) => `${i.schemeId}: ${i.anchorText}`),
    exactRepeatInstanceCount: instances.filter((i) => i.exactRepeat).length,
    lightAnchorInstanceCount: instances.filter((i) => i.lightAnchor).length,
    suppressedLightRunCount: core.suppressedLightRunCount,
    suppressedDoubleCount: core.suppressedDoubleCount,
    excludedSchemeIds: [...parsed.options.excludedSchemeIds],
    minRunLength: parsed.options.minRunLength,
    maxAnchorWords: parsed.options.maxAnchorWords,
    notes,
  };
}

export function analyzeAnaphoraInventory(
  input: AnaphoraDepthInput,
): AnaphoraInventoryResult {
  return inventoryFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* 2. Openings, endings, and middles                                   */
/* ------------------------------------------------------------------ */

export type AnaphoraAnchorSide = "opening" | "ending";

export interface AnaphoraAnchorFamily {
  side: AnaphoraAnchorSide;
  /** The returning first or last word. */
  word: string;
  /** Longest phrase every member shares at that side. */
  sharedPhrase: string;
  sharedPhraseWords: readonly string[];
  lightAnchor: boolean;
  /** Clauses opening or landing on the word. */
  clauseCount: number;
  clauseIndexes: readonly number[];
  writtenIndexes: readonly number[];
  /** Gaps between successive members, in clauses. */
  gaps: readonly number[];
  /** Members standing immediately after the previous member. */
  successiveCount: number;
  /** Longest successive stretch inside the family. */
  longestSuccessiveStretch: number;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  stanzaIndexes: readonly number[];
  voices: readonly AnaphoraLabelCount[];
  sections: readonly AnaphoraLabelCount[];
}

export interface AnaphoraOpeningsResult {
  writtenLineCount: number;
  clauseCount: number;
  /** Anaphora, epistrophe, symploce, mesodiplosis, conduplicatio. */
  runs: readonly AnaphoraInstance[];
  runCount: number;
  omittedRunCount: number;
  schemeCounts: readonly AnaphoraSchemeCount[];
  openingFamilies: readonly AnaphoraAnchorFamily[];
  openingFamilyCount: number;
  omittedOpeningFamilyCount: number;
  endingFamilies: readonly AnaphoraAnchorFamily[];
  endingFamilyCount: number;
  omittedEndingFamilyCount: number;
  /** Families whose members never stand successive. */
  returningOnlyFamilyCount: number;
  suppressedLightRunCount: number;
  notes: readonly string[];
}

const OPENING_SCHEMES: readonly AnaphoraSchemeId[] = [
  "anaphora",
  "epistrophe",
  "symploce",
  "mesodiplosis",
  "conduplicatio",
];

function anchorFamilies(
  parsed: ParsedInput,
  side: AnaphoraAnchorSide,
): AnaphoraAnchorFamily[] {
  const byWord = new Map<string, AnaphoraClause[]>();
  for (const clause of parsed.clauses) {
    if (clause.wordCount < 2) continue;
    const word =
      side === "opening"
        ? clause.words[0]
        : clause.words[clause.wordCount - 1];
    const list = byWord.get(word);
    if (list) list.push(clause);
    else byWord.set(word, [clause]);
  }
  const families: AnaphoraAnchorFamily[] = [];
  for (const [word, members] of byWord) {
    if (members.length < parsed.options.minRunLength) continue;
    const sharedPhraseWords =
      side === "opening"
        ? commonPrefixWords(
            members.map((clause) => clause.words),
            parsed.options.maxAnchorWords,
          )
        : commonSuffixWords(
            members.map((clause) => clause.words),
            parsed.options.maxAnchorWords,
          );
    const clauseIndexes = members.map((clause) => clause.clauseIndex);
    const gaps = clauseIndexes
      .slice(1)
      .map((index, i) => index - clauseIndexes[i]);
    let longestStretch = 1;
    let stretch = 1;
    for (const gap of gaps) {
      stretch = gap === 1 ? stretch + 1 : 1;
      longestStretch = Math.max(longestStretch, stretch);
    }
    families.push({
      side,
      word,
      sharedPhrase: sharedPhraseWords.join(" "),
      sharedPhraseWords,
      lightAnchor: isLightAnaphoraAnchor(sharedPhraseWords),
      clauseCount: members.length,
      clauseIndexes,
      writtenIndexes: uniqueInOrder(
        members.map((clause) => String(clause.writtenIndex)),
      ).map(Number),
      gaps,
      successiveCount: gaps.filter((gap) => gap === 1).length,
      longestSuccessiveStretch: longestStretch,
      firstWrittenIndex: members[0].writtenIndex,
      lastWrittenIndex: members[members.length - 1].writtenIndex,
      stanzaIndexes: uniqueInOrder(
        members.map((clause) => String(clause.stanzaIndex)),
      ).map(Number),
      voices: labelCounts(members.map((clause) => clause.voice)),
      sections: labelCounts(members.map((clause) => clause.section)),
    });
  }
  return families.sort(
    (a, b) =>
      b.clauseCount - a.clauseCount ||
      a.clauseIndexes[0] - b.clauseIndexes[0],
  );
}

function openingsFromCore(core: Core): AnaphoraOpeningsResult {
  const runs = core.instances.filter((instance) =>
    OPENING_SCHEMES.includes(instance.schemeId),
  );
  const openingFamilies = anchorFamilies(core.parsed, "opening");
  const endingFamilies = anchorFamilies(core.parsed, "ending");
  const notes = baseNotes(core);
  notes.push(
    "A run is successive clauses; an anchor family is every clause opening or landing on the same word across the piece, successive or not. A family whose members never stand successive is a returning opening or landing, not a drumbeat run, and neither reading claims the other.",
  );
  return {
    writtenLineCount: core.parsed.lines.length,
    clauseCount: core.parsed.clauses.length,
    runs: runs.slice(0, MAX_ANAPHORA_INSTANCES_LISTED),
    runCount: runs.length,
    omittedRunCount: Math.max(0, runs.length - MAX_ANAPHORA_INSTANCES_LISTED),
    schemeCounts: schemeCounts(runs),
    openingFamilies: openingFamilies.slice(0, MAX_ANAPHORA_FAMILIES_LISTED),
    openingFamilyCount: openingFamilies.length,
    omittedOpeningFamilyCount: Math.max(
      0,
      openingFamilies.length - MAX_ANAPHORA_FAMILIES_LISTED,
    ),
    endingFamilies: endingFamilies.slice(0, MAX_ANAPHORA_FAMILIES_LISTED),
    endingFamilyCount: endingFamilies.length,
    omittedEndingFamilyCount: Math.max(
      0,
      endingFamilies.length - MAX_ANAPHORA_FAMILIES_LISTED,
    ),
    returningOnlyFamilyCount: [...openingFamilies, ...endingFamilies].filter(
      (family) => family.successiveCount === 0,
    ).length,
    suppressedLightRunCount: core.suppressedLightRunCount,
    notes,
  };
}

export function analyzeAnaphoraOpenings(
  input: AnaphoraDepthInput,
): AnaphoraOpeningsResult {
  return openingsFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* 3. Handovers, frames, and mirrors                                   */
/* ------------------------------------------------------------------ */

export interface AnaphoraHandoversResult {
  writtenLineCount: number;
  clauseCount: number;
  /** Anadiplosis, epanalepsis, and antimetabole instances. */
  instances: readonly AnaphoraInstance[];
  instanceCount: number;
  omittedInstanceCount: number;
  schemeCounts: readonly AnaphoraSchemeCount[];
  handoverLinkCount: number;
  /** Longest anadiplosis chain, in links; 0 when none stand. */
  longestChainLinks: number;
  chainAnchors: readonly string[];
  bookendCount: number;
  mirrorCount: number;
  mirrorPairChecks: number;
  mirrorPairLimitReached: boolean;
  notes: readonly string[];
}

const HANDOVER_SCHEMES: readonly AnaphoraSchemeId[] = [
  "anadiplosis",
  "epanalepsis",
  "antimetabole",
];

function handoversFromCore(core: Core): AnaphoraHandoversResult {
  const instances = core.instances.filter((instance) =>
    HANDOVER_SCHEMES.includes(instance.schemeId),
  );
  const chains = instances.filter(
    (instance) => instance.schemeId === "anadiplosis",
  );
  const longestChainLinks =
    chains.length > 0
      ? Math.max(...chains.map((instance) => instance.links.length))
      : 0;
  const notes = baseNotes(core);
  notes.push(
    "Only exact words hand over, frame, or mirror here. A pronoun or synonym carrying the same idea across the boundary is the same gesture in meaning, read by motif and narrative readings rather than claimed as these shapes.",
  );
  return {
    writtenLineCount: core.parsed.lines.length,
    clauseCount: core.parsed.clauses.length,
    instances: instances.slice(0, MAX_ANAPHORA_INSTANCES_LISTED),
    instanceCount: instances.length,
    omittedInstanceCount: Math.max(
      0,
      instances.length - MAX_ANAPHORA_INSTANCES_LISTED,
    ),
    schemeCounts: schemeCounts(instances),
    handoverLinkCount: chains.reduce(
      (sum, instance) => sum + instance.links.length,
      0,
    ),
    longestChainLinks,
    chainAnchors: chains
      .filter((instance) => instance.links.length === longestChainLinks)
      .flatMap((instance) => instance.links.map((link) => link.phrase)),
    bookendCount: instances.filter(
      (instance) => instance.schemeId === "epanalepsis",
    ).length,
    mirrorCount: instances.filter(
      (instance) => instance.schemeId === "antimetabole",
    ).length,
    mirrorPairChecks: core.mirrorPairChecks,
    mirrorPairLimitReached: core.mirrorPairLimitReached,
    notes,
  };
}

export function analyzeAnaphoraHandovers(
  input: AnaphoraDepthInput,
): AnaphoraHandoversResult {
  return handoversFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* 4. Within-unit repetition                                           */
/* ------------------------------------------------------------------ */

export interface AnaphoraWithinResult {
  writtenLineCount: number;
  /** Epizeuxis, diacope, ploce, and polyptoton instances. */
  instances: readonly AnaphoraInstance[];
  instanceCount: number;
  omittedInstanceCount: number;
  schemeCounts: readonly AnaphoraSchemeCount[];
  /** Largest immediate repetition count; 0 when none stand. */
  mostImmediateRepetitions: number;
  diacopeGapWords: readonly number[];
  ploceGapWords: readonly number[];
  polyptotonForms: readonly string[];
  suppressedDoubleCount: number;
  diacopeMaxGapWords: number;
  notes: readonly string[];
}

const WITHIN_SCHEMES: readonly AnaphoraSchemeId[] = [
  "epizeuxis",
  "diacope",
  "ploce",
  "polyptoton",
];

function withinFromCore(core: Core): AnaphoraWithinResult {
  const instances = core.instances.filter((instance) =>
    WITHIN_SCHEMES.includes(instance.schemeId),
  );
  const immediate = instances.filter(
    (instance) => instance.schemeId === "epizeuxis",
  );
  const notes = baseNotes(core);
  notes.push(
    `Within-unit schemes read the written line, so punctuation inside the line does not cut a spaced return in two. Diacope and ploce are split at the stated distance of ${core.parsed.options.diacopeMaxGapWords} intervening ${plural(core.parsed.options.diacopeMaxGapWords, "word")}; the boundary is a ruler, and a return just past it is named ploce with its distance beside it.`,
  );
  return {
    writtenLineCount: core.parsed.lines.length,
    instances: instances.slice(0, MAX_ANAPHORA_INSTANCES_LISTED),
    instanceCount: instances.length,
    omittedInstanceCount: Math.max(
      0,
      instances.length - MAX_ANAPHORA_INSTANCES_LISTED,
    ),
    schemeCounts: schemeCounts(instances),
    mostImmediateRepetitions:
      immediate.length > 0
        ? Math.max(...immediate.map((instance) => instance.occurrenceCount))
        : 0,
    diacopeGapWords: instances
      .filter((instance) => instance.schemeId === "diacope")
      .map((instance) => instance.gapWords ?? 0),
    ploceGapWords: instances
      .filter((instance) => instance.schemeId === "ploce")
      .map((instance) => instance.gapWords ?? 0),
    polyptotonForms: instances
      .filter((instance) => instance.schemeId === "polyptoton")
      .map((instance) => instance.forms.join(" / ")),
    suppressedDoubleCount: core.suppressedDoubleCount,
    diacopeMaxGapWords: core.parsed.options.diacopeMaxGapWords,
    notes,
  };
}

export function analyzeAnaphoraWithin(
  input: AnaphoraDepthInput,
): AnaphoraWithinResult {
  return withinFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* 5. Framing and voice                                                */
/* ------------------------------------------------------------------ */

export interface AnaphoraStanceCount {
  stance: AnaphoraFramingStance;
  occurrenceCount: number;
  nearInstanceCount: number;
}

export interface AnaphoraSignalCount {
  signalId: string;
  name: string;
  stance: AnaphoraFramingStance;
  origin: AnaphoraSignalOrigin;
  occurrenceCount: number;
  nearInstanceCount: number;
  negatedCount: number;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
}

export interface AnaphoraLabelProfile {
  label: string;
  writtenLineCount: number;
  instanceCount: number;
  framingOccurrenceCount: number;
  schemeCounts: readonly AnaphoraSchemeCount[];
}

export interface AnaphoraFramingResult {
  writtenLineCount: number;
  occurrences: readonly AnaphoraFramingOccurrence[];
  occurrenceCount: number;
  omittedOccurrenceCount: number;
  presentSignalCount: number;
  signalCounts: readonly AnaphoraSignalCount[];
  stanceCounts: readonly AnaphoraStanceCount[];
  announcedReturnCount: number;
  cyclicalReturnCount: number;
  callAndResponseCount: number;
  refusalCount: number;
  namedFormCount: number;
  framingNearInstanceCount: number;
  framingAloneCount: number;
  negatedFramingCount: number;
  quotedFramingCount: number;
  emphasisedFramingCount: number;
  writerAddedSignalCount: number;
  omittedAdditionalSignalCount: number;
  voices: readonly AnaphoraLabelProfile[];
  sections: readonly AnaphoraLabelProfile[];
  unlabelledVoiceLineCount: number;
  unlabelledSectionLineCount: number;
  framingLineWindow: number;
  notes: readonly string[];
}

function labelProfiles(
  core: Core,
  pick: (line: AnaphoraWrittenLine) => string | null,
): AnaphoraLabelProfile[] {
  const labels: string[] = [];
  for (const line of core.parsed.lines) {
    const label = pick(line);
    if (label !== null && !labels.includes(label)) labels.push(label);
  }
  return labels
    .slice(0, MAX_ANAPHORA_GROUPS_LISTED)
    .map((label) => {
      const ownLines = core.parsed.lines.filter(
        (line) => pick(line) === label,
      );
      const ownIndexes = new Set(ownLines.map((line) => line.writtenIndex));
      const ownInstances = core.instances.filter((instance) =>
        instance.writtenIndexes.some((index) => ownIndexes.has(index)),
      );
      return {
        label,
        writtenLineCount: ownLines.length,
        instanceCount: ownInstances.length,
        framingOccurrenceCount: core.framingOccurrences.filter(
          (occurrence) => ownIndexes.has(occurrence.writtenIndex),
        ).length,
        schemeCounts: schemeCounts(ownInstances),
      };
    });
}

function framingFromCore(core: Core): AnaphoraFramingResult {
  const occurrences = core.framingOccurrences;
  const bySignal = new Map<string, AnaphoraFramingOccurrence[]>();
  for (const occurrence of occurrences) {
    const list = bySignal.get(occurrence.signalId);
    if (list) list.push(occurrence);
    else bySignal.set(occurrence.signalId, [occurrence]);
  }
  const signalCounts: AnaphoraSignalCount[] = [...bySignal.entries()]
    .map(([signalId, own]) => ({
      signalId,
      name: own[0].name,
      stance: own[0].stance,
      origin: own[0].origin,
      occurrenceCount: own.length,
      nearInstanceCount: own.filter((o) => o.nearInstance).length,
      negatedCount: own.filter((o) => o.negated).length,
      firstWrittenIndex: Math.min(...own.map((o) => o.writtenIndex)),
      lastWrittenIndex: Math.max(...own.map((o) => o.writtenIndex)),
    }))
    .sort(
      (a, b) =>
        b.occurrenceCount - a.occurrenceCount ||
        a.firstWrittenIndex - b.firstWrittenIndex,
    );
  const stanceCounts: AnaphoraStanceCount[] = ANAPHORA_FRAMING_STANCES.flatMap(
    (stance) => {
      const own = occurrences.filter((o) => o.stance === stance);
      return own.length === 0
        ? []
        : [
            {
              stance,
              occurrenceCount: own.length,
              nearInstanceCount: own.filter((o) => o.nearInstance).length,
            },
          ];
    },
  );
  const countStance = (stance: AnaphoraFramingStance) =>
    occurrences.filter((o) => o.stance === stance).length;
  const notes = baseNotes(core);
  if (occurrences.length === 0) {
    notes.push(
      "No catalogued framing wording stands in the written lines. A return can be framed by structure, delivery, or wording the catalog does not know; the writer can add framing signals at their own wording.",
    );
  } else {
    notes.push(
      `Framing reads as standing beside an instance inside ${core.parsed.options.framingLineWindow} neighbouring ${plural(core.parsed.options.framingLineWindow, "line")}. Where signals overlap, the longer wording stands and the shorter is not counted twice. Framing is a claim about how to take a return, not a settlement of it.`,
    );
  }
  return {
    writtenLineCount: core.parsed.lines.length,
    occurrences: occurrences.slice(0, MAX_ANAPHORA_FRAMING_LISTED),
    occurrenceCount: occurrences.length,
    omittedOccurrenceCount: Math.max(
      0,
      occurrences.length - MAX_ANAPHORA_FRAMING_LISTED,
    ),
    presentSignalCount: bySignal.size,
    signalCounts,
    stanceCounts,
    announcedReturnCount: countStance("announced-return"),
    cyclicalReturnCount: countStance("cyclical-return"),
    callAndResponseCount: countStance("call-and-response"),
    refusalCount: countStance("refusal"),
    namedFormCount: countStance("named-form"),
    framingNearInstanceCount: occurrences.filter((o) => o.nearInstance)
      .length,
    framingAloneCount: occurrences.filter((o) => !o.nearInstance).length,
    negatedFramingCount: occurrences.filter((o) => o.negated).length,
    quotedFramingCount: occurrences.filter((o) => o.quoted).length,
    emphasisedFramingCount: occurrences.filter((o) => o.emphasised).length,
    writerAddedSignalCount: core.parsed.framingSignals.filter(
      (signal) => signal.origin === "writer-added",
    ).length,
    omittedAdditionalSignalCount: core.parsed.omittedAdditionalSignalCount,
    voices: labelProfiles(core, (line) => line.voice),
    sections: labelProfiles(core, (line) => line.section),
    unlabelledVoiceLineCount: core.parsed.lines.filter(
      (line) => line.voice === null,
    ).length,
    unlabelledSectionLineCount: core.parsed.lines.filter(
      (line) => line.section === null,
    ).length,
    framingLineWindow: core.parsed.options.framingLineWindow,
    notes,
  };
}

export function analyzeAnaphoraFraming(
  input: AnaphoraDepthInput,
): AnaphoraFramingResult {
  return framingFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* 6. Declared instances                                               */
/* ------------------------------------------------------------------ */

export type DeclaredAnaphoraStatus = "present" | "absent";
export type DeclaredSchemeStatus = "present" | "absent" | "not-stated";

export interface DeclaredAnaphoraReading {
  name: string;
  forms: readonly string[];
  schemeId: AnaphoraSchemeId | null;
  /** The declared wording stands somewhere in the clauses. */
  status: DeclaredAnaphoraStatus;
  /** An instance of the stated scheme meets the declared wording. */
  schemeStatus: DeclaredSchemeStatus;
  writtenIndexes: readonly number[];
  clauseIndexes: readonly number[];
  matchingInstanceCount: number;
  matchingAnchors: readonly string[];
  expectedRunLength: number | null;
  longestMatchingRun: number;
  /** Whether a matching instance reaches the stated length. */
  reachesStatedRunLength: boolean | null;
  evidence: string;
}

export interface DeclaredAnaphoraResult {
  writtenLineCount: number;
  readings: readonly DeclaredAnaphoraReading[];
  declaredCount: number;
  omittedDeclaredCount: number;
  presentCount: number;
  absentCount: number;
  schemePresentCount: number;
  schemeAbsentCount: number;
  /** Instances no declaration names. */
  undeclaredInstances: readonly AnaphoraInstance[];
  undeclaredInstanceCount: number;
  omittedUndeclaredInstanceCount: number;
  notes: readonly string[];
}

function phraseStandsIn(
  phraseWords: readonly string[],
  words: readonly string[],
): boolean {
  if (phraseWords.length === 0 || phraseWords.length > words.length) {
    return false;
  }
  for (let start = 0; start + phraseWords.length <= words.length; start++) {
    if (phraseWords.every((word, offset) => words[start + offset] === word)) {
      return true;
    }
  }
  return false;
}

function declaredFromCore(core: Core): DeclaredAnaphoraResult {
  const { parsed, instances } = core;
  const notes = baseNotes(core);
  const matchedInstanceIndexes = new Set<number>();
  const readings: DeclaredAnaphoraReading[] = parsed.declared.map(
    (declared) => {
      const name = cleanLabel(declared.name) ?? "declared scheme";
      const forms = (declared.forms?.length ? declared.forms : [name])
        .slice(0, MAX_ANAPHORA_FORMS_PER_LIST)
        .map((form) => normalizeAnaphoraWords(form).join(" "))
        .filter((form) => form.length > 0);
      const formWords = forms.map((form) => form.split(" "));
      const schemeId =
        declared.schemeId && getAnaphoraScheme(declared.schemeId)
          ? declared.schemeId
          : null;
      if (declared.schemeId && !schemeId) {
        notes.push(
          `The declared scheme "${declared.schemeId}" for "${name}" is not in the catalog, so the declaration is read at its wording alone.`,
        );
      }
      const standingClauses = parsed.clauses.filter((clause) =>
        formWords.some((phrase) => phraseStandsIn(phrase, clause.words)),
      );
      const matching = instances
        .map((instance, index) => ({ instance, index }))
        .filter(({ instance }) => {
          if (schemeId && instance.schemeId !== schemeId) return false;
          const anchorStands = formWords.some(
            (phrase) =>
              phraseStandsIn(phrase, instance.anchorWords) ||
              phraseStandsIn(instance.anchorWords, phrase),
          );
          const unitStands = instance.clauseIndexes.some((clauseIndex) =>
            formWords.some((phrase) =>
              phraseStandsIn(phrase, parsed.clauses[clauseIndex].words),
            ),
          );
          return anchorStands || unitStands;
        });
      for (const { index } of matching) matchedInstanceIndexes.add(index);
      const expectedRunLength =
        declared.expectedRunLength !== undefined &&
        Number.isInteger(declared.expectedRunLength) &&
        declared.expectedRunLength >= 1 &&
        declared.expectedRunLength <= 100
          ? declared.expectedRunLength
          : null;
      if (
        declared.expectedRunLength !== undefined &&
        expectedRunLength === null
      ) {
        notes.push(
          `The stated run length (${declared.expectedRunLength}) for "${name}" was set aside: it must be a whole number from 1 to 100.`,
        );
      }
      const longestMatchingRun =
        matching.length > 0
          ? Math.max(...matching.map(({ instance }) => instance.runLength))
          : 0;
      const status: DeclaredAnaphoraStatus =
        standingClauses.length > 0 ? "present" : "absent";
      const schemeStatus: DeclaredSchemeStatus = !schemeId
        ? "not-stated"
        : matching.length > 0
          ? "present"
          : "absent";
      return {
        name,
        forms,
        schemeId,
        status,
        schemeStatus,
        writtenIndexes: uniqueInOrder(
          standingClauses.map((clause) => String(clause.writtenIndex)),
        ).map(Number),
        clauseIndexes: standingClauses.map((clause) => clause.clauseIndex),
        matchingInstanceCount: matching.length,
        matchingAnchors: uniqueInOrder(
          matching.map(
            ({ instance }) =>
              `${instance.schemeId}: ${instance.anchorText}`,
          ),
        ),
        expectedRunLength,
        longestMatchingRun,
        reachesStatedRunLength:
          expectedRunLength === null
            ? null
            : longestMatchingRun >= expectedRunLength,
        evidence:
          status === "absent"
            ? `The declared wording (${forms.map((form) => `"${form}"`).join(", ")}) does not stand in the clauses as written.`
            : schemeStatus === "absent"
              ? `The declared wording stands, and no ${schemeId} instance meets it at that wording.`
              : `The declared wording stands in ${standingClauses.length} ${plural(standingClauses.length, "clause")} and meets ${matching.length} ${plural(matching.length, "instance")}.`,
      };
    },
  );
  const undeclared = instances.filter(
    (_, index) => !matchedInstanceIndexes.has(index),
  );
  if (readings.length === 0) {
    notes.push(
      "No scheme was declared, so every instance stands unnamed by a declaration; that is an ordinary way to draft, and the instances are listed for the writer to claim or refuse.",
    );
  } else {
    notes.push(
      "A declaration is read at the wording stated: a scheme carried in other words, or in structure alone, reads as absent here, and that absence describes the wording, not the intention.",
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    readings,
    declaredCount: readings.length,
    omittedDeclaredCount: parsed.omittedDeclaredCount,
    presentCount: readings.filter((r) => r.status === "present").length,
    absentCount: readings.filter((r) => r.status === "absent").length,
    schemePresentCount: readings.filter((r) => r.schemeStatus === "present")
      .length,
    schemeAbsentCount: readings.filter((r) => r.schemeStatus === "absent")
      .length,
    undeclaredInstances: undeclared.slice(0, MAX_ANAPHORA_INSTANCES_LISTED),
    undeclaredInstanceCount: undeclared.length,
    omittedUndeclaredInstanceCount: Math.max(
      0,
      undeclared.length - MAX_ANAPHORA_INSTANCES_LISTED,
    ),
    notes,
  };
}

export function analyzeDeclaredAnaphora(
  input: AnaphoraDepthInput,
): DeclaredAnaphoraResult {
  return declaredFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* 7. System                                                           */
/* ------------------------------------------------------------------ */

export interface AnaphoraMeeting {
  schemeIds: readonly [AnaphoraSchemeId, AnaphoraSchemeId];
  /** Written lines where both schemes stand. */
  lineCount: number;
  writtenIndexes: readonly number[];
}

export type AnaphoraThirdId = "beginning" | "middle" | "end";

export interface AnaphoraThird {
  third: AnaphoraThirdId;
  writtenLineCount: number;
  instanceCount: number;
  framingOccurrenceCount: number;
  schemeIds: readonly AnaphoraSchemeId[];
}

export interface AnaphoraSuccession {
  fromSchemeId: AnaphoraSchemeId;
  toSchemeId: AnaphoraSchemeId;
  count: number;
}

export interface AnaphoraReturningAnchor {
  schemeId: AnaphoraSchemeId;
  anchorText: string;
  instanceCount: number;
  writtenIndexes: readonly number[];
}

export interface AnaphoraCrowdedLine {
  writtenIndex: number;
  text: string;
  instanceCount: number;
  schemeIds: readonly AnaphoraSchemeId[];
  framingOccurrenceCount: number;
}

export interface AnaphoraSystemResult {
  writtenLineCount: number;
  clauseCount: number;
  presentSchemeIds: readonly AnaphoraSchemeId[];
  presentSchemeCount: number;
  meetings: readonly AnaphoraMeeting[];
  meetingCount: number;
  omittedMeetingCount: number;
  /** Connected sets of meeting schemes, each in catalog order. */
  linkedGroups: readonly (readonly AnaphoraSchemeId[])[];
  isolatedSchemeIds: readonly AnaphoraSchemeId[];
  thirds: readonly AnaphoraThird[];
  /** Scheme sequence by first line, then catalog order. */
  succession: readonly AnaphoraSchemeId[];
  successionCounts: readonly AnaphoraSuccession[];
  returningAnchors: readonly AnaphoraReturningAnchor[];
  returningAnchorCount: number;
  crowdedLine: AnaphoraCrowdedLine | null;
  stanzaInstanceCounts: readonly AnaphoraLabelCount[];
  notes: readonly string[];
}

function systemFromCore(core: Core): AnaphoraSystemResult {
  const { parsed, instances } = core;
  const presentSchemeIds = ANAPHORA_SCHEME_IDS.filter((id) =>
    instances.some((instance) => instance.schemeId === id),
  );
  const linesByScheme = new Map<AnaphoraSchemeId, Set<number>>();
  for (const id of presentSchemeIds) {
    linesByScheme.set(
      id,
      new Set(
        instances
          .filter((instance) => instance.schemeId === id)
          .flatMap((instance) => instance.writtenIndexes),
      ),
    );
  }
  const meetings: AnaphoraMeeting[] = [];
  for (let a = 0; a < presentSchemeIds.length; a++) {
    for (let b = a + 1; b < presentSchemeIds.length; b++) {
      const first = linesByScheme.get(presentSchemeIds[a]) ?? new Set();
      const second = linesByScheme.get(presentSchemeIds[b]) ?? new Set();
      const shared = [...first]
        .filter((index) => second.has(index))
        .sort((x, y) => x - y);
      if (shared.length > 0) {
        meetings.push({
          schemeIds: [presentSchemeIds[a], presentSchemeIds[b]],
          lineCount: shared.length,
          writtenIndexes: shared,
        });
      }
    }
  }
  meetings.sort(
    (a, b) =>
      b.lineCount - a.lineCount ||
      a.writtenIndexes[0] - b.writtenIndexes[0],
  );

  // Connected groups of meeting schemes (union-find over catalog ids).
  const parent = new Map<AnaphoraSchemeId, AnaphoraSchemeId>(
    presentSchemeIds.map((id) => [id, id]),
  );
  const find = (id: AnaphoraSchemeId): AnaphoraSchemeId => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root) ?? root;
    return root;
  };
  for (const meeting of meetings) {
    const [a, b] = meeting.schemeIds;
    const rootA = find(a);
    const rootB = find(b);
    if (rootA !== rootB) parent.set(rootB, rootA);
  }
  const groupsByRoot = new Map<AnaphoraSchemeId, AnaphoraSchemeId[]>();
  for (const id of presentSchemeIds) {
    const root = find(id);
    const group = groupsByRoot.get(root);
    if (group) group.push(id);
    else groupsByRoot.set(root, [id]);
  }
  const linkedGroups = [...groupsByRoot.values()].filter(
    (group) => group.length > 1,
  );
  const isolatedSchemeIds = presentSchemeIds.filter(
    (id) => (groupsByRoot.get(find(id)) ?? []).length === 1,
  );

  const thirdOf = (writtenIndex: number): AnaphoraThirdId => {
    const total = parsed.lines.length;
    if (total === 0) return "beginning";
    const share = writtenIndex / total;
    return share < 1 / 3 ? "beginning" : share < 2 / 3 ? "middle" : "end";
  };
  const thirds: AnaphoraThird[] = (
    ["beginning", "middle", "end"] as AnaphoraThirdId[]
  ).map((third) => {
    const ownLines = parsed.lines.filter(
      (line) => thirdOf(line.writtenIndex) === third,
    );
    const ownInstances = instances.filter(
      (instance) => thirdOf(instance.firstWrittenIndex) === third,
    );
    return {
      third,
      writtenLineCount: ownLines.length,
      instanceCount: ownInstances.length,
      framingOccurrenceCount: core.framingOccurrences.filter(
        (occurrence) => thirdOf(occurrence.writtenIndex) === third,
      ).length,
      schemeIds: ANAPHORA_SCHEME_IDS.filter((id) =>
        ownInstances.some((instance) => instance.schemeId === id),
      ),
    };
  });

  const succession = instances.map((instance) => instance.schemeId);
  const successionMap = new Map<string, AnaphoraSuccession>();
  for (let i = 0; i + 1 < succession.length; i++) {
    const key = `${succession[i]}${succession[i + 1]}`;
    const row = successionMap.get(key);
    if (row) row.count++;
    else {
      successionMap.set(key, {
        fromSchemeId: succession[i],
        toSchemeId: succession[i + 1],
        count: 1,
      });
    }
  }
  const successionCounts = [...successionMap.values()].sort(
    (a, b) => b.count - a.count,
  );

  const anchorMap = new Map<string, AnaphoraInstance[]>();
  for (const instance of instances) {
    const key = `${instance.schemeId}${instance.anchorText}`;
    const list = anchorMap.get(key);
    if (list) list.push(instance);
    else anchorMap.set(key, [instance]);
  }
  const returningAnchors: AnaphoraReturningAnchor[] = [...anchorMap.values()]
    .filter((own) => own.length > 1)
    .map((own) => ({
      schemeId: own[0].schemeId,
      anchorText: own[0].anchorText,
      instanceCount: own.length,
      writtenIndexes: uniqueInOrder(
        own.flatMap((instance) =>
          instance.writtenIndexes.map((index) => String(index)),
        ),
      ).map(Number),
    }))
    .sort(
      (a, b) =>
        b.instanceCount - a.instanceCount ||
        a.writtenIndexes[0] - b.writtenIndexes[0],
    );

  const instancesByLine = new Map<number, AnaphoraInstance[]>();
  for (const instance of instances) {
    for (const index of instance.writtenIndexes) {
      const list = instancesByLine.get(index);
      if (list) list.push(instance);
      else instancesByLine.set(index, [instance]);
    }
  }
  let crowdedLine: AnaphoraCrowdedLine | null = null;
  for (const line of parsed.lines) {
    const own = instancesByLine.get(line.writtenIndex) ?? [];
    if (own.length === 0) continue;
    const candidate: AnaphoraCrowdedLine = {
      writtenIndex: line.writtenIndex,
      text: line.text,
      instanceCount: own.length,
      schemeIds: ANAPHORA_SCHEME_IDS.filter((id) =>
        own.some((instance) => instance.schemeId === id),
      ),
      framingOccurrenceCount: core.framingOccurrences.filter(
        (occurrence) => occurrence.writtenIndex === line.writtenIndex,
      ).length,
    };
    if (
      !crowdedLine ||
      candidate.schemeIds.length > crowdedLine.schemeIds.length ||
      (candidate.schemeIds.length === crowdedLine.schemeIds.length &&
        candidate.instanceCount > crowdedLine.instanceCount)
    ) {
      crowdedLine = candidate;
    }
  }

  const notes = baseNotes(core);
  notes.push(
    "Two schemes meet when their instances share a written line; sharing a line is not the same as interacting, and a meeting names the lines so the writer can weigh the company the schemes keep.",
  );
  return {
    writtenLineCount: parsed.lines.length,
    clauseCount: parsed.clauses.length,
    presentSchemeIds,
    presentSchemeCount: presentSchemeIds.length,
    meetings: meetings.slice(0, MAX_ANAPHORA_MEETINGS_LISTED),
    meetingCount: meetings.length,
    omittedMeetingCount: Math.max(
      0,
      meetings.length - MAX_ANAPHORA_MEETINGS_LISTED,
    ),
    linkedGroups,
    isolatedSchemeIds,
    thirds,
    succession,
    successionCounts,
    returningAnchors: returningAnchors.slice(0, MAX_ANAPHORA_FAMILIES_LISTED),
    returningAnchorCount: returningAnchors.length,
    crowdedLine,
    stanzaInstanceCounts: labelCounts(
      instances.flatMap((instance) =>
        instance.stanzaIndexes.map((index) => `stanza ${index + 1}`),
      ),
    ),
    notes,
  };
}

export function analyzeAnaphoraSystem(
  input: AnaphoraDepthInput,
): AnaphoraSystemResult {
  return systemFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* 8. Named shapes                                                     */
/* ------------------------------------------------------------------ */

export type AnaphoraShapeId =
  | "paired-opening"
  | "threefold-opening"
  | "opening-ladder"
  | "landing-series"
  | "woven-frame"
  | "handover"
  | "handover-chain"
  | "bookend-unit"
  | "immediate-chant"
  | "spaced-return"
  | "mirrored-pair"
  | "root-turn"
  | "announced-repetition"
  | "refused-repetition"
  | "mixed-schemes"
  | "single-scheme"
  | "voices-split-by-scheme"
  | "declared-absent"
  | "undeclared-instance"
  | "no-catalogued-scheme";

export interface AnaphoraShapeDefinition {
  id: AnaphoraShapeId;
  name: string;
  /** The exact operational rule, stated in full. */
  definition: string;
  tradition: string;
  provenance: Provenance;
}

function shape(
  id: AnaphoraShapeId,
  name: string,
  definition: string,
  tradition: string,
): AnaphoraShapeDefinition {
  return { id, name, definition, tradition, provenance: ANAPHORA_CATALOG_PROVENANCE };
}

export const ANAPHORA_SHAPES: readonly AnaphoraShapeDefinition[] = [
  shape("paired-opening", "Paired opening", "An anaphora run of exactly two successive clauses.", "the opening stated twice, the smallest drumbeat"),
  shape("threefold-opening", "Threefold opening", "An anaphora run of exactly three successive clauses.", "the tricolon shape in openings: pattern set, then completed"),
  shape("opening-ladder", "Opening ladder", "An anaphora run of four or more successive clauses.", "sermon and slam accumulation, clause on clause"),
  shape("landing-series", "Landing series", "An epistrophe run of three or more successive clauses.", "the hammered ending of oratory and song"),
  shape("woven-frame", "Woven frame", "At least one symploce instance: both ends held, the middle changing.", "classical symploce, opening and landing woven"),
  shape("handover", "Handover", "At least one anadiplosis link: a clause's ending phrase opens the next.", "the hinge word of argument and lament"),
  shape("handover-chain", "Handover chain", "An anadiplosis instance of two or more links across three or more clauses.", "gradatio, the chain of cause or longing built link by link"),
  shape("bookend-unit", "Bookend unit", "At least one epanalepsis instance: a clause ends where it began.", "the clause closing its own circle"),
  shape("immediate-chant", "Immediate chant", "An epizeuxis instance of three or more immediate repetitions.", "chant and lament, the knock repeated"),
  shape("spaced-return", "Spaced return", "At least one diacope instance: a content word returning across a small gap in the line.", "the lyric return leaning on what stands between"),
  shape("mirrored-pair", "Mirrored pair", "At least one antimetabole instance: two content words reversed across successive clauses.", "the aphorism's lock, each term defined by the other"),
  shape("root-turn", "Root turn", "At least one polyptoton instance: one root in changed forms.", "the root acting, suffering, and naming itself in turn"),
  shape("announced-repetition", "Announced repetition", "Announced-return or call-and-response framing standing inside the stated window of a scheme instance.", "the teller naming the return as it happens, or summoning the room into it"),
  shape("refused-repetition", "Refused repetition", "Refusal framing standing inside the stated window of a scheme instance.", "the return framed by its refusal, which the piece may then repeat"),
  shape("mixed-schemes", "Mixed schemes", "Three or more scheme kinds present in the piece.", "a field of returns rather than a single device"),
  shape("single-scheme", "Single scheme", "Exactly one scheme kind present in the piece.", "one device carried through, the plainest architecture"),
  shape("voices-split-by-scheme", "Voices split by scheme", "Two or more labelled voices carry instances, and no scheme kind is carried by more than one of them.", "call and response divided by device, each voice its own scheme"),
  shape("declared-absent", "Declared scheme absent", "At least one declared instance absent at its stated wording.", "the stated design read against the draft, wording by wording"),
  shape("undeclared-instance", "Instance nobody declared", "At least one declaration stands, and at least one instance is named by no declaration.", "the draft returning in arrangements the design did not state"),
  shape("no-catalogued-scheme", "No catalogued scheme", "No scheme instance stands in the written lines at the stated minimums.", "plain varied succession, a tradition of its own"),
];

export const ANAPHORA_SHAPE_IDS: readonly AnaphoraShapeId[] =
  ANAPHORA_SHAPES.map((entry) => entry.id);

export function getAnaphoraShape(id: string): AnaphoraShapeDefinition | null {
  return ANAPHORA_SHAPES.find((entry) => entry.id === id) ?? null;
}

export interface AnaphoraShapeMatch {
  shapeId: AnaphoraShapeId;
  name: string;
  definition: string;
  tradition: string;
  /** The evidence satisfying the stated rule. */
  reasons: readonly string[];
  schemeIds: readonly AnaphoraSchemeId[];
  anchors: readonly string[];
  writtenIndexes: readonly number[];
}

export interface AnaphoraShapesResult {
  writtenLineCount: number;
  matches: readonly AnaphoraShapeMatch[];
  matchedShapeIds: readonly AnaphoraShapeId[];
  notes: readonly string[];
}

function shapesFromCore(core: Core): AnaphoraShapesResult {
  const { instances, framingOccurrences } = core;
  const declared = declaredFromCore(core);
  const matches: AnaphoraShapeMatch[] = [];
  const add = (
    shapeId: AnaphoraShapeId,
    reasons: string[],
    own: readonly AnaphoraInstance[],
  ) => {
    const definition = getAnaphoraShape(shapeId);
    if (!definition || reasons.length === 0) return;
    matches.push({
      shapeId,
      name: definition.name,
      definition: definition.definition,
      tradition: definition.tradition,
      reasons,
      schemeIds: ANAPHORA_SCHEME_IDS.filter((id) =>
        own.some((instance) => instance.schemeId === id),
      ),
      anchors: uniqueInOrder(
        own.map((instance) => `${instance.schemeId}: ${instance.anchorText}`),
      ),
      writtenIndexes: uniqueInOrder(
        own.flatMap((instance) =>
          instance.writtenIndexes.map((index) => String(index)),
        ),
      ).map(Number),
    });
  };
  const ofScheme = (id: AnaphoraSchemeId) =>
    instances.filter((instance) => instance.schemeId === id);
  const describe = (own: readonly AnaphoraInstance[]) =>
    own.map(
      (instance) =>
        `${instance.schemeId} on "${instance.anchorText}" at line${instance.writtenIndexes.length > 1 ? "s" : ""} ${instance.writtenIndexes.map((i) => i + 1).join(", ")} (run of ${instance.runLength})`,
    );

  const anaphora = ofScheme("anaphora");
  add("paired-opening", describe(anaphora.filter((i) => i.runLength === 2)), anaphora.filter((i) => i.runLength === 2));
  add("threefold-opening", describe(anaphora.filter((i) => i.runLength === 3)), anaphora.filter((i) => i.runLength === 3));
  add("opening-ladder", describe(anaphora.filter((i) => i.runLength >= 4)), anaphora.filter((i) => i.runLength >= 4));
  const landings = ofScheme("epistrophe").filter((i) => i.runLength >= 3);
  add("landing-series", describe(landings), landings);
  add("woven-frame", describe(ofScheme("symploce")), ofScheme("symploce"));
  const handovers = ofScheme("anadiplosis");
  add("handover", describe(handovers), handovers);
  const chains = handovers.filter((i) => i.links.length >= 2);
  add("handover-chain", describe(chains), chains);
  add("bookend-unit", describe(ofScheme("epanalepsis")), ofScheme("epanalepsis"));
  const chants = ofScheme("epizeuxis").filter((i) => i.occurrenceCount >= 3);
  add("immediate-chant", describe(chants), chants);
  add("spaced-return", describe(ofScheme("diacope")), ofScheme("diacope"));
  add("mirrored-pair", describe(ofScheme("antimetabole")), ofScheme("antimetabole"));
  add("root-turn", describe(ofScheme("polyptoton")), ofScheme("polyptoton"));

  const framingNear = (stances: readonly AnaphoraFramingStance[]) =>
    framingOccurrences.filter(
      (occurrence) => occurrence.nearInstance && stances.includes(occurrence.stance),
    );
  const announced = framingNear(["announced-return", "call-and-response"]);
  add(
    "announced-repetition",
    announced.map(
      (o) => `"${o.displayForm}" (${o.stance}) at line ${o.writtenIndex + 1}, beside ${o.nearSchemeIds.join(", ")}`,
    ),
    instances.filter((instance) =>
      announced.some((o) =>
        instance.writtenIndexes.some(
          (index) =>
            Math.abs(index - o.writtenIndex) <=
            core.parsed.options.framingLineWindow,
        ),
      ),
    ),
  );
  const refused = framingNear(["refusal"]);
  add(
    "refused-repetition",
    refused.map(
      (o) => `"${o.displayForm}" at line ${o.writtenIndex + 1}, beside ${o.nearSchemeIds.join(", ")}`,
    ),
    instances.filter((instance) =>
      refused.some((o) =>
        instance.writtenIndexes.some(
          (index) =>
            Math.abs(index - o.writtenIndex) <=
            core.parsed.options.framingLineWindow,
        ),
      ),
    ),
  );

  const presentKinds = ANAPHORA_SCHEME_IDS.filter((id) =>
    instances.some((instance) => instance.schemeId === id),
  );
  if (presentKinds.length >= 3) {
    add(
      "mixed-schemes",
      [`${presentKinds.length} scheme kinds stand: ${presentKinds.join(", ")}.`],
      instances,
    );
  }
  if (presentKinds.length === 1) {
    add(
      "single-scheme",
      [`Only ${presentKinds[0]} stands, in ${instances.length} ${plural(instances.length, "instance")}.`],
      instances,
    );
  }

  const framing = framingFromCore(core);
  const carryingVoices = framing.voices.filter(
    (voice) => voice.instanceCount > 0,
  );
  if (carryingVoices.length >= 2) {
    const kindsByVoice = carryingVoices.map((voice) =>
      voice.schemeCounts.map((row) => row.schemeId),
    );
    const shared = presentKinds.filter(
      (id) => kindsByVoice.filter((kinds) => kinds.includes(id)).length > 1,
    );
    if (shared.length === 0) {
      add(
        "voices-split-by-scheme",
        carryingVoices.map(
          (voice) =>
            `Voice "${voice.label}" carries ${voice.schemeCounts.map((row) => row.schemeId).join(", ")}.`,
        ),
        instances,
      );
    }
  }

  const absentDeclared = declared.readings.filter(
    (reading) => reading.status === "absent",
  );
  if (absentDeclared.length > 0) {
    add(
      "declared-absent",
      absentDeclared.map(
        (reading) =>
          `"${reading.name}" is absent at its stated wording (${reading.forms.map((form) => `"${form}"`).join(", ")}).`,
      ),
      [],
    );
  }
  if (declared.declaredCount > 0 && declared.undeclaredInstanceCount > 0) {
    add(
      "undeclared-instance",
      [
        `${declared.undeclaredInstanceCount} ${plural(declared.undeclaredInstanceCount, "instance")} are named by no declaration.`,
      ],
      declared.undeclaredInstances,
    );
  }
  if (instances.length === 0 && core.parsed.lines.length > 0) {
    add(
      "no-catalogued-scheme",
      [
        `No scheme instance stands across ${core.parsed.lines.length} written ${plural(core.parsed.lines.length, "line")} at the stated minimums.`,
      ],
      [],
    );
  }

  const notes = baseNotes(core);
  notes.push(
    "A shape match describes repetition architecture at its stated rule, not genre, form membership, or quality: a piece can match several shapes at once, and matching none is an ordinary shape with traditions of its own.",
  );
  return {
    writtenLineCount: core.parsed.lines.length,
    matches,
    matchedShapeIds: matches.map((match) => match.shapeId),
    notes,
  };
}

export function analyzeAnaphoraShapes(
  input: AnaphoraDepthInput,
): AnaphoraShapesResult {
  return shapesFromCore(buildCore(parseInput(input)));
}

/* ------------------------------------------------------------------ */
/* Aggregate                                                           */
/* ------------------------------------------------------------------ */

export interface AnaphoraDepthAnalysis {
  version: string;
  inventory: AnaphoraInventoryResult;
  openings: AnaphoraOpeningsResult;
  handovers: AnaphoraHandoversResult;
  within: AnaphoraWithinResult;
  framing: AnaphoraFramingResult;
  declared: DeclaredAnaphoraResult;
  system: AnaphoraSystemResult;
  shapes: AnaphoraShapesResult;
  summary: readonly string[];
  assumptions: readonly string[];
  notes: readonly string[];
}

export function analyzeAnaphoraDepth(
  input: AnaphoraDepthInput,
): AnaphoraDepthAnalysis {
  const core = buildCore(parseInput(input));
  const inventory = inventoryFromCore(core);
  const openings = openingsFromCore(core);
  const handovers = handoversFromCore(core);
  const within = withinFromCore(core);
  const framing = framingFromCore(core);
  const declared = declaredFromCore(core);
  const system = systemFromCore(core);
  const shapes = shapesFromCore(core);

  const summary: string[] = [];
  if (inventory.writtenLineCount === 0) {
    summary.push(
      "No written lines were supplied, so no repetition scheme is read; an empty piece is described as it stands.",
    );
  } else {
    summary.push(
      `${inventory.instanceCount} scheme ${plural(inventory.instanceCount, "instance")} of ${inventory.presentSchemeCount} ${plural(inventory.presentSchemeCount, "kind")} stand across ${inventory.writtenLineCount} written ${plural(inventory.writtenLineCount, "line")} (${inventory.clauseCount} ${plural(inventory.clauseCount, "clause")}), on ${inventory.schemeLineCount} of those lines.`,
    );
    if (inventory.schemeCounts.length > 0) {
      summary.push(
        `Schemes present: ${inventory.schemeCounts.map((row) => `${row.schemeId} (${row.instanceCount})`).join(", ")}.`,
      );
    }
    if (inventory.longestRun > 0) {
      summary.push(
        `The longest run stands at ${inventory.longestRun} successive units: ${inventory.longestRunAnchors.join("; ")}.`,
      );
    }
    if (framing.occurrenceCount > 0) {
      summary.push(
        `Framing stands ${framing.occurrenceCount} ${plural(framing.occurrenceCount, "time")}: ${framing.announcedReturnCount} announced-return, ${framing.cyclicalReturnCount} cyclical-return, ${framing.callAndResponseCount} call-and-response, ${framing.refusalCount} refusal, ${framing.namedFormCount} named-form; ${framing.framingNearInstanceCount} beside an instance inside the stated window.`,
      );
    }
    if (declared.declaredCount > 0) {
      summary.push(
        `${declared.declaredCount} declared ${plural(declared.declaredCount, "instance")} read against the page: ${declared.presentCount} present at the stated wording, ${declared.absentCount} absent; ${declared.undeclaredInstanceCount} ${plural(declared.undeclaredInstanceCount, "instance")} are named by no declaration.`,
      );
    }
    if (shapes.matchedShapeIds.length > 0) {
      summary.push(
        `Named shapes matched at their stated rules: ${shapes.matchedShapeIds.join(", ")}.`,
      );
    }
  }

  const assumptions: string[] = [
    `Successive schemes read clauses at their punctuation; within-unit schemes read the written line. Runs need ${core.parsed.options.minRunLength} successive units, anchors are read up to ${core.parsed.options.maxAnchorWords} ${plural(core.parsed.options.maxAnchorWords, "word")}, and a light anchor built only from function words needs a third unit.`,
    `Diacope and ploce are split at ${core.parsed.options.diacopeMaxGapWords} intervening ${plural(core.parsed.options.diacopeMaxGapWords, "word")}; polyptoton reads changed forms inside ${ANAPHORA_POLYPTOTON_WINDOW_WORDS} words in a line or across successive clauses in different lines; framing stands beside an instance inside ${core.parsed.options.framingLineWindow} neighbouring ${plural(core.parsed.options.framingLineWindow, "line")}.`,
    "Written lines are the ruler for distribution: in prose laid out in paragraphs, one line can hold a page, and thirds and stanza counts describe the layout as supplied.",
    "The catalogs are authored starting vocabularies, not censuses of repetition: framing wording they do not know is missed, never treated as absent from the language, and the writer can add framing signals at their own wording.",
    "Voice and section follow the labels supplied; unlabelled lines stay unlabelled.",
  ];

  const notes = uniqueInOrder([
    ...inventory.notes,
    ...openings.notes,
    ...handovers.notes,
    ...within.notes,
    ...framing.notes,
    ...declared.notes,
    ...system.notes,
    ...shapes.notes,
  ]);

  return {
    version: ANAPHORA_DEPTH_VERSION,
    inventory,
    openings,
    handovers,
    within,
    framing,
    declared,
    system,
    shapes,
    summary,
    assumptions,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Markdown                                                            */
/* ------------------------------------------------------------------ */

export interface AnaphoraMarkdownOptions {
  title?: string;
}

function escapeCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\r?\n/g, " ");
}

export function renderAnaphoraDepthMarkdown(
  analysis: AnaphoraDepthAnalysis,
  options: AnaphoraMarkdownOptions = {},
): string {
  const title = cleanLabel(options.title) ?? "Anaphora depth reading";
  const lines: string[] = [`# ${title}`, "", "## Summary", ""];
  for (const entry of analysis.summary) lines.push(`- ${entry}`);
  lines.push("", "## Scheme inventory", "");
  if (analysis.inventory.instances.length === 0) {
    lines.push("No catalogued scheme stands in the written lines.", "");
  } else {
    lines.push(
      "| Scheme | Anchor | Lines | Run | Evidence |",
      "| --- | --- | --- | ---: | --- |",
    );
    for (const instance of analysis.inventory.instances) {
      lines.push(
        `| ${instance.schemeId} | ${escapeCell(instance.anchorText)} | ${instance.writtenIndexes.map((i) => i + 1).join(", ")} | ${instance.runLength} | ${escapeCell(instance.evidence)} |`,
      );
    }
    lines.push("");
    for (const row of analysis.inventory.schemeCounts) {
      const entry = getAnaphoraScheme(row.schemeId);
      if (entry) {
        lines.push(
          `- **${entry.name}** (${row.instanceCount}): ${entry.definition} Counter-reading: ${entry.counterReading}`,
        );
      }
    }
    lines.push("");
  }

  lines.push("## Anchor families", "");
  const families = [
    ...analysis.openings.openingFamilies,
    ...analysis.openings.endingFamilies,
  ];
  if (families.length === 0) {
    lines.push("No opening or ending word returns across the piece.", "");
  } else {
    lines.push(
      "| Side | Word | Shared phrase | Clauses | Successive |",
      "| --- | --- | --- | ---: | ---: |",
    );
    for (const family of families) {
      lines.push(
        `| ${family.side} | ${escapeCell(family.word)} | ${escapeCell(family.sharedPhrase)} | ${family.clauseCount} | ${family.successiveCount} |`,
      );
    }
    lines.push("");
  }

  lines.push("## Framing and voice", "");
  lines.push(
    `- Framing occurrences: ${analysis.framing.occurrenceCount} (${analysis.framing.announcedReturnCount} announced-return, ${analysis.framing.cyclicalReturnCount} cyclical-return, ${analysis.framing.callAndResponseCount} call-and-response, ${analysis.framing.refusalCount} refusal, ${analysis.framing.namedFormCount} named-form).`,
    `- Framing beside an instance inside the stated window: ${analysis.framing.framingNearInstanceCount}; framing alone: ${analysis.framing.framingAloneCount}.`,
  );
  for (const voice of analysis.framing.voices) {
    lines.push(
      `- Voice "${escapeCell(voice.label)}": ${voice.instanceCount} ${plural(voice.instanceCount, "instance")} (${voice.schemeCounts.map((row) => `${row.schemeId} ${row.instanceCount}`).join(", ") || "no schemes"}).`,
    );
  }
  for (const section of analysis.framing.sections) {
    lines.push(
      `- Section "${escapeCell(section.label)}": ${section.instanceCount} ${plural(section.instanceCount, "instance")} (${section.schemeCounts.map((row) => `${row.schemeId} ${row.instanceCount}`).join(", ") || "no schemes"}).`,
    );
  }
  lines.push("");

  lines.push("## Declared instances", "");
  if (analysis.declared.readings.length === 0) {
    lines.push("No scheme was declared.", "");
  } else {
    lines.push(
      "| Declared | Wording | Scheme | Lines | Matching instances |",
      "| --- | --- | --- | --- | ---: |",
    );
    for (const reading of analysis.declared.readings) {
      lines.push(
        `| ${escapeCell(reading.name)} | ${reading.status} | ${reading.schemeStatus} | ${reading.writtenIndexes.map((i) => i + 1).join(", ") || "—"} | ${reading.matchingInstanceCount} |`,
      );
    }
    lines.push("");
  }

  lines.push("## System", "");
  lines.push(
    `- Scheme kinds present: ${analysis.system.presentSchemeCount}; meetings inside a line: ${analysis.system.meetingCount}; isolated schemes: ${analysis.system.isolatedSchemeIds.join(", ") || "none"}.`,
    `- Thirds (instances / framing): ${analysis.system.thirds.map((third) => `${third.third} ${third.instanceCount}/${third.framingOccurrenceCount}`).join(", ")}.`,
  );
  if (analysis.system.crowdedLine) {
    lines.push(
      `- Most crowded line: ${analysis.system.crowdedLine.writtenIndex + 1} — "${escapeCell(analysis.system.crowdedLine.text)}" (${analysis.system.crowdedLine.instanceCount} instances: ${analysis.system.crowdedLine.schemeIds.join(", ")}).`,
    );
  }
  lines.push("");

  lines.push("## Named shapes", "");
  if (analysis.shapes.matches.length === 0) {
    lines.push("No named shape matches at its stated rule.", "");
  } else {
    for (const match of analysis.shapes.matches) {
      lines.push(
        `- **${match.name}** (${match.shapeId}): ${match.definition} ${match.reasons.join(" ")}`,
      );
    }
    lines.push("");
  }

  lines.push("## Assumptions", "");
  for (const assumption of analysis.assumptions) {
    lines.push(`- ${assumption}`);
  }
  lines.push("", "## Notes", "");
  for (const note of analysis.notes) lines.push(`- ${note}`);
  lines.push("");
  return lines.join("\n");
}
