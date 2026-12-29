// Chiasmus depth analyzer (mirrored, opposed, and matching
// arrangements read in depth — chiasmus in exact words, in changed
// root forms, in phrases, and nested across four clauses; antithesis
// as contrast pairs, contrast constructions, negation turns, and
// balanced opposition inside a matching frame; parallelism as shared
// frames, shared skeletons, equal members, and longer series —
// together with the framing wording that announces a reversal, a
// contrast, a balance, or a choice, the writer's declared figures
// read against the page, and the named architectures these three
// families can take across a whole piece. Descriptive readings in
// the engine's §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this one is
// careful not to re-read it:
//   - engine/rhetoric.ts reads parallelism, antithesis markers, and
//     antimetabole as hits over punctuation segments. Here a hit is
//     only the starting point: mirrors are read for their span and
//     whether the returning terms keep their exact form, change
//     form, travel as phrases, or nest across four clauses;
//     contrasts are read for pole order, construction, negation, and
//     whether the opposed terms stand inside a matching frame;
//     parallel members are read for anchors, varying slots,
//     skeletons, member lengths, and series shape. Framing, declared
//     figures, voice and section distribution, meetings between
//     forms, and whole-piece shapes stand beside the instances.
//   - engine/anaphoraDepth.ts reads repetition schemes, the exact
//     mirrored pair among them. Here the mirror is one family of
//     three, read beside the opposition and the matching frame it so
//     often travels with, rather than beside the other repetition
//     schemes.
//   - engine/paradoxDepth.ts follows opposed poles held together as
//     a paradox. Here an opposed pair is read as arrangement —
//     where the poles stand, in what order, inside what frame —
//     whether or not the piece holds them as a paradox.
//   - engine/cadenceDepth.ts reads phrase lengths and pauses. Here
//     member length is read only as part of a parallel series: even,
//     ascending, descending, or mixed.
// This module asks the arrangement questions those leave open, over
// written lines that may carry a voice label, a section, and a
// stanza position, each line read as the clauses its punctuation
// marks:
//   - form catalog and inventory: twelve forms in three families,
//     with traditions, operational definitions, limits, and
//     counter-readings, and every instance of each standing in the
//     piece, with terms, clauses, lines, voices, and sections;
//   - mirrors: exact, root, phrase, and nested chiasmus, read by
//     term pair, span, scope, and position;
//   - contrasts: a curated, writer-extensible contrast-pair catalog
//     read by pole order and distance, contrast constructions,
//     negation turns across a shared frame, and balanced antithesis
//     where opposition stands inside parallelism;
//   - frames: frame and skeleton parallelism, isocolon, and
//     parallel series, read by anchors, varying slots, skeletons,
//     and member-length movement;
//   - framing and voice: wording that announces a contrast ("on the
//     other hand"), a reversal ("the other way round"), a balance
//     ("side by side"), a choice ("choose"), a refusal of balance
//     ("all or nothing"), or names the form ("mirror", "antithesis"),
//     what it stands near, and which voices and sections carry which
//     families;
//   - declared figures: figures the writer declares — name, form or
//     family where stated, term forms, a stated instance count where
//     given — read against the page, with instances nobody declared
//     named;
//   - system and shapes: which forms meet inside a clause, linked
//     groups and isolated forms, distribution across thirds, form
//     succession, returning terms, the most crowded clause, and exact
//     operational matches for named architectures — an exact mirror,
//     a root mirror, a nested mirror, a phrase mirror, a single
//     contrast, a balanced contrast, a construction contrast, a
//     negation turn, a parallel pair, triad, and longer series, equal
//     members, ascending and descending members, a mirror or a
//     contrast inside parallelism, all three families together, a
//     single family, announced reversal or contrast, voices split by
//     family, a declared figure absent at its wording, an instance
//     nobody declared, and a piece with no catalogued form at all —
//     every match listed, none declared the piece's form or meaning.
//
// Descriptive, not a grade: there is deliberately no score, rank,
// severity, or error field anywhere in this module. A balanced
// aphorism, a page of plain varied sentences, a lyric built on one
// contrast pair, and a draft whose every clause mirrors the last are
// each described as what they are; all of those shapes have long
// traditions behind them. Counts say where terms reverse, oppose, or
// line up, and in what arrangement; they say nothing about whether
// the arrangement lands, which is delivery, context, and listening.
//
// Honesty rules, same as the rest of the engine: an arrangement here
// is exact normalized words and stated word tables, not proof of
// intent — two content words can reverse by accident in ordinary
// prose, a contrast pair can stand without opposed ideas, and a
// shared skeleton can be grammar settling, so every form carries
// that counter-reading beside its reading. Clauses are punctuation
// segments, not a grammatical parse: the broader grammatical mirror
// (subject and object trading places in other words), opposition
// built from unlisted terms, and parallelism carried by syntax with
// different function words can all pass unseen. Skeletons are word
// classes read from spelling and a function-word table, not parts of
// speech. Root kinship is candidate bases from spelling, not
// etymology. Framing wording is a claim about how to take an
// arrangement, not a settlement of it: "on the other hand" can
// introduce plain addition. Unlabelled lines are never assigned a
// guessed voice or section, and tables follow occurrence count then
// first appearance, or first appearance alone, never worth.
//
// Pure functions only: no storage, no DOM, no clock, no randomness.

import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const CHIASMUS_DEPTH_VERSION = "chiasmus-depth-1";

/** Written lines read in one piece; more are counted and named. */
export const MAX_CHIASMUS_LINES = 20_000;
/** Word tokens read in one piece; more are counted and named. */
export const MAX_CHIASMUS_WORDS = 200_000;
/** Instances listed per reading; the instance count stays exact. */
export const MAX_CHIASMUS_INSTANCES_LISTED = 24;
/** Framing occurrences listed; the occurrence count stays exact. */
export const MAX_CHIASMUS_FRAMING_LISTED = 24;
/** Meeting rows listed; the meeting count stays exact. */
export const MAX_CHIASMUS_MEETINGS_LISTED = 24;
/** Voice/section rows listed; the row count stays exact. */
export const MAX_CHIASMUS_GROUPS_LISTED = 128;
/** Writer-added contrast pairs read; more are counted and named. */
export const MAX_ADDITIONAL_CONTRAST_PAIRS = 64;
/** Writer-added framing signals read; more are counted and named. */
export const MAX_ADDITIONAL_CHIASMUS_SIGNALS = 64;
/** Declared figures read; more are counted and named. */
export const MAX_DECLARED_CHIASMUS_FIGURES = 64;
/** Forms read per declared, pole, or writer-added wording list. */
export const MAX_CHIASMUS_FORMS_PER_LIST = 24;
/**
 * Default widest distance, in words, between the two terms of a
 * mirror inside one clause of the pair. Wider reversals are read as
 * ordinary word order returning, and the ruler is stated.
 */
export const DEFAULT_CHIASMUS_MAX_MIRROR_SPAN_WORDS = 8;
/** Default widest member-length difference a parallel pair may carry. */
export const DEFAULT_CHIASMUS_MAX_LENGTH_DIFFERENCE = 2;
/**
 * Default neighbouring written lines across which framing wording
 * still reads as standing beside an instance.
 */
export const DEFAULT_CHIASMUS_FRAMING_LINE_WINDOW = 1;
/**
 * Reversed-pair checks for mirrors. Past the cap, mirrors are read
 * from the pairs checked so far and the reading says so; the other
 * families are never capped this way.
 */
export const MAX_CHIASMUS_MIRROR_PAIR_CHECKS = 100_000;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type ChiasmusDepthFeatureId =
  | "form-inventory"
  | "mirrors"
  | "contrasts"
  | "frames"
  | "framing-and-voice"
  | "declared-figures"
  | "system-and-shapes";

export interface ChiasmusDepthFeature {
  id: ChiasmusDepthFeatureId;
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
  version: CHIASMUS_DEPTH_VERSION,
  note: "Original authored descriptions of standard mirrored, opposed, and parallel arrangements; no verse, speech, examples, or wording copied from any text.",
};

function feature(
  partial: Omit<ChiasmusDepthFeature, "provenance">,
): ChiasmusDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const CHIASMUS_DEPTH_FEATURES: readonly ChiasmusDepthFeature[] = [
  feature({
    id: "form-inventory",
    name: "Form inventory",
    tradition:
      "classical rhetoric's schemes of arrangement, carried by oratory, aphorism, sermon, rap, and song: terms reversing, opposing, or lining up slot by slot",
    definition:
      "The twelve catalogued forms a piece carries — exact, root, phrase, and nested chiasmus; contrast pair, contrast construction, negation contrast, and balanced antithesis; frame parallelism, skeleton parallelism, isocolon, and parallel series — every instance with its terms, clauses, lines, voices, and sections, and how the instances distribute across forms and families.",
    detection:
      "Written lines are read as clauses at their punctuation. Each form is a stated arrangement of exact normalized words, candidate root bases, a curated contrast-pair catalog, or a function-word skeleton; case, punctuation, and spacing are set aside, and the clauses as written stand beside every instance.",
    limits:
      "An arrangement is observable; deliberateness is not. The same reversal may be a lock closing or ordinary prose settling, and each form carries that counter-reading. A mirror, opposition, or frame carried by synonym or syntax alone is not seen here.",
    example: "we shape our tools / our tools shape us",
  }),
  feature({
    id: "mirrors",
    name: "Mirrors",
    tradition:
      "oratory and aphorism: the mirrored pair that locks two terms together, and the nested return that closes a larger circle",
    definition:
      "Chiasmus read in depth: exact mirrors where both terms return in the same form, root mirrors where a term returns changed, phrase mirrors where two short phrases trade places, and nested mirrors where four successive clauses open or land A B B A — each with its term pair, span, scope, and positions.",
    detection:
      "Two content terms standing in one order in a clause and the reverse order in the successive clause, inside the stated span, read as an exact or root mirror; the same A B B A sequence inside one clause reads as a within-clause mirror. Two content-bearing phrases trading places read as a phrase mirror, and four successive clauses whose first or last content words run A B B A read as a nested mirror.",
    limits:
      "Exact and root words are required; the broader grammatical mirror needs a parse this module does not claim. Any two content words can reverse by accident, so every mirror names its pair and span for the writer to weigh.",
    example: "cold night and warm day / warm day and cold night",
  }),
  feature({
    id: "contrasts",
    name: "Contrasts",
    tradition:
      "antithesis in oratory, sermon, and song: opposed ideas set side by side so each term is heard against its contrary",
    definition:
      "Antithesis read in depth: contrast pairs from a curated, writer-extensible catalog standing within a clause or across successive clauses, contrast constructions (\"not … but …\", \"either … or …\"), negation turns across a shared frame, and balanced antithesis where the opposed terms stand inside parallel clauses — each with pole order and distance.",
    detection:
      "Pair poles are matched by their stated forms and light spelling variants. A construction is matched over a line's word stream inside its stated gap. A negation turn needs exactly one of two successive clauses negated, with a shared opening and a shared term or frame. Balanced antithesis names the combination of a successive contrast pair with a parallel reading of the same clauses.",
    limits:
      "Antithesis lives in the ideas, not the words. A listed pair can appear without opposed ideas, and opposed ideas can be built from words no table lists. The markers are observed; the opposition is the writer's reading.",
    example: "we asked for light in the morning / we prayed for dark in the evening",
  }),
  feature({
    id: "frames",
    name: "Frames",
    tradition:
      "parallelism and isocolon, from classical oratory to the balanced couplet and the rap bar: matching members whose contents line up slot by slot",
    definition:
      "Parallelism read in depth: frame parallelism held by shared openings and same-position anchors, skeleton parallelism held by a matching function-word skeleton, isocolon where parallel members match in length, and parallel series of three or more members — each with anchors, varying slots, skeletons, and member-length movement.",
    detection:
      "Successive clauses inside the stated length difference are read for same-position anchors, shared opening and ending, and skeleton agreement, where the skeleton is word classes from spelling and a function-word table. A run of successive parallel pairs reads as a series, and its member lengths read as even, ascending, descending, or mixed.",
    limits:
      "There is no part-of-speech parser here: genuinely parallel clauses with different function words can pass unseen, and skeleton look-alikes stand as candidates for the writer to judge. Exact repetition is named as exact, not dressed as variation.",
    example: "she opened the gate for the morning / she closed the gate for the night",
  }),
  feature({
    id: "framing-and-voice",
    name: "Framing and voice",
    tradition:
      "the teller's hand on the arrangement: wording that announces a contrast, a reversal, a balance, or a choice, refuses the middle, or names the form, and the voices a piece gives its arrangements to",
    definition:
      "Framing wording that announces a contrast (\"on the other hand\", \"by contrast\"), a reversal (\"the other way round\", \"in reverse\"), a balance (\"side by side\", \"either way\"), a choice (\"choose\", \"which one\"), a refusal of balance (\"all or nothing\", \"no middle ground\"), or names the form (\"mirror\", \"antithesis\", \"parallel\"), what it stands near inside the stated window, and which voices and sections carry which families.",
    detection:
      "Framing signals carry their own stance and are matched against an authored catalog the writer can extend or trim, longer wordings standing over shorter ones. A framing occurrence reads as standing beside an instance when an instance stands within the stated line window. Voice and section follow the labels supplied; unlabelled lines stay unlabelled.",
    limits:
      "Framing is a claim about how to take an arrangement, not a settlement of it: \"on the other hand\" can introduce plain addition, and \"mirror\" can name a bathroom fixture. Proximity is not aim: the framing may belong to another clause entirely.",
    example: "on the other hand, turn it around, side by side",
  }),
  feature({
    id: "declared-figures",
    name: "Declared figures",
    tradition:
      "the writer's stated design read against the draft, as declared readings elsewhere in the engine keep intention and page visibly separate",
    definition:
      "Figures the writer declares — the name, the form or family where stated, the term forms, and a stated instance count where given — read against the page: where the declared wording stands, which instances meet it, whether the stated count is reached, which declarations are absent at their wording, and which instances nobody declared.",
    detection:
      "Declared forms are matched as contiguous normalized words inside clauses. A declaration reads as present or absent at its stated wording, and separately as present or absent as the stated form or family when one is named. An instance counts as undeclared when no declaration's form stands in its terms or its clauses under a matching form or family.",
    limits:
      "A declaration is read at the wording stated: a figure the writer carries in other words, or in structure alone, reads as absent here, and that absence describes the wording, not the intention.",
    example: "declared: exact chiasmus on \"shape\" and \"tools\"",
  }),
  feature({
    id: "system-and-shapes",
    name: "System and shapes",
    tradition:
      "structural reading of a piece as a field of arrangements: which forms meet, which stand alone, which terms return, and the named architectures reversal, opposition, and matching frames can take across a whole draft",
    definition:
      "How the forms present relate to each other — meetings inside a clause, linked groups, isolated forms — how instances distribute across thirds, voices, and sections, how forms succeed each other, which terms return in separate instances, the most crowded clause, and exact matches for named shapes, from an exact mirror to a piece with no catalogued form at all.",
    detection:
      "Two forms meet when their instances share a clause; groups are the connected sets of meeting forms. Thirds follow clause position. Each named shape states its operational rule in its definition, and every match lists the forms, terms, and lines that satisfy it.",
    limits:
      "Sharing a clause is not the same as interacting: a mirror and a contrast can stand in one clause as plain sequence. Shape matches are exact readings of stated rules, offered as architectures to recognise or refuse; a piece can match several shapes, or none, without either saying how it should be built.",
    example: "a balanced contrast answered by a parallel triad",
  }),
];

export const CHIASMUS_DEPTH_FEATURE_IDS: readonly ChiasmusDepthFeatureId[] =
  CHIASMUS_DEPTH_FEATURES.map((f) => f.id);

export function getChiasmusDepthFeature(
  id: string,
): ChiasmusDepthFeature | null {
  return CHIASMUS_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Form catalog                                                        */
/* ------------------------------------------------------------------ */

export type ChiasmusFamilyId = "chiasmus" | "antithesis" | "parallelism";

export const CHIASMUS_FAMILY_IDS: readonly ChiasmusFamilyId[] = [
  "chiasmus",
  "antithesis",
  "parallelism",
];

export type ChiasmusFormId =
  | "exact-chiasmus"
  | "root-chiasmus"
  | "phrase-chiasmus"
  | "nested-chiasmus"
  | "contrast-pair"
  | "contrast-construction"
  | "negation-contrast"
  | "balanced-antithesis"
  | "frame-parallelism"
  | "skeleton-parallelism"
  | "isocolon"
  | "parallel-series";

/**
 * How directly the page shows the form. "observed-shape" = the
 * arrangement itself is on the page (terms reversing, members
 * matching). "candidate-meaning" = markers of the arrangement are on
 * the page, but the figure turns on opposed ideas or a skeleton read
 * without a parse, which only the writer can confirm.
 */
export type ChiasmusCertainty = "observed-shape" | "candidate-meaning";

export interface ChiasmusForm {
  id: ChiasmusFormId;
  family: ChiasmusFamilyId;
  name: string;
  /** Greek/Latin name where the tradition carries one. */
  classicalName: string;
  certainty: ChiasmusCertainty;
  tradition: string;
  definition: string;
  /** What the tradition says the form can do. A possibility, not a promise. */
  effect: string;
  /** How this module sees it, in plain language. */
  detection: string;
  /** Where that sight runs out. */
  limits: string;
  /** The plain reading that stands against a figure here. */
  counterReading: string;
  /** Original example written for VersoPad. */
  example: string;
  provenance: Provenance;
}

export const CHIASMUS_CATALOG_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: CHIASMUS_DEPTH_VERSION,
  note: "Original authored descriptions of standard mirrored, opposed, and parallel arrangements and framing wording; writer-extensible lists, not dictionaries of figurative usage.",
};

function form(partial: Omit<ChiasmusForm, "provenance">): ChiasmusForm {
  return { ...partial, provenance: CHIASMUS_CATALOG_PROVENANCE };
}

export const CHIASMUS_FORMS: readonly ChiasmusForm[] = [
  form({
    id: "exact-chiasmus",
    family: "chiasmus",
    name: "Exact chiasmus",
    classicalName: "chiasmus (Greek: crossing, after the letter chi); in exact words, antimetabole",
    certainty: "observed-shape",
    tradition: "oratory and aphorism: the mirrored pair that locks two terms together",
    definition:
      "Two content terms stand in one order in a clause and return in reverse order in the successive clause — A B, then B A — or run A B B A inside one clause.",
    effect:
      "The mirror makes the two terms feel locked together: each is defined by the other, and the reversal can land as wit, justice, or a trap closing.",
    detection:
      "First occurrences decide the order. Successive clauses need both terms in each, the distance between them inside the stated span in both clauses. Inside one clause the four standings run A B B A inside the stated span with room for the doubled middle. Each reversed pair is its own instance, with positions and spans named.",
    limits:
      "Exact words are required; the broader grammatical mirror needs a parse this module does not claim, and a mirror spread over non-successive clauses is a larger architecture read through returning terms, not claimed here.",
    counterReading:
      "Ordinary prose reverses word pairs constantly — the road home, home by road — where the mirror is grammar settling, not a lock closing.",
    example: "we shape our tools / our tools shape us",
  }),
  form({
    id: "root-chiasmus",
    family: "chiasmus",
    name: "Root chiasmus",
    classicalName: "chiasmus with polyptoton: the mirror in changed forms",
    certainty: "observed-shape",
    tradition: "oratory and song: the mirror where a term returns wearing a different ending",
    definition:
      "Two terms reverse order across successive clauses, with at least one term returning in a changed form of the same root — loving the road, the road loved back.",
    effect:
      "The changed form lets the mirror also turn the grammar: what acted is acted on, and the family resemblance of the forms is heard before the reversal is parsed.",
    detection:
      "Term standings across successive clauses whose candidate root bases meet, at least one pair of surface forms differing, neither term a function word, spans inside the stated ruler. Derived kin built by suffix is kept apart from the root by the base guards. The surface forms and shared roots are named.",
    limits:
      "Candidate bases are spelling families, not etymology: words that merely look related can meet, and true kin with changed spelling can pass unseen.",
    counterReading:
      "Inflection is ordinary grammar: successive clauses about loving will hold loved and lover by necessity, and their order can reverse with no mirror intended.",
    example: "loving the road home / the road home loved us back",
  }),
  form({
    id: "phrase-chiasmus",
    family: "chiasmus",
    name: "Phrase chiasmus",
    classicalName: "chiasmus of members: whole phrases trading places",
    certainty: "observed-shape",
    tradition: "balanced prose and the couplet: paired phrases crossing over",
    definition:
      "Two short phrases stand in one order in a clause and trade places in the successive clause — cold night and warm day, warm day and cold night.",
    effect:
      "Whole scenes trade places rather than single terms, so the reversal is heard as two pictures exchanging frames.",
    detection:
      "Two-word phrases carrying a content word, sharing no word with each other, first standings deciding the order across successive clauses, the distance between phrase starts inside the stated span. Each traded pair is its own instance.",
    limits:
      "Only two-word phrases are read, and only exact ones; a phrase returning with a changed adjective is the same gesture in meaning but not the shape read here.",
    counterReading:
      "A list revisited in a different order — packing, unpacking, a route retraced — trades phrases by plain reference, with no crossing intended.",
    example: "cold night and warm day / warm day and cold night",
  }),
  form({
    id: "nested-chiasmus",
    family: "chiasmus",
    name: "Nested chiasmus",
    classicalName: "ring composition / inclusio at clause scale: A B B A",
    certainty: "observed-shape",
    tradition: "ring composition in epic, scripture-shaped prose, and song structure: the return that closes a circle around a centre",
    definition:
      "Four successive clauses open, or land, on content words running A B B A, so the outer pair frames the inner pair.",
    effect:
      "The outer return frames everything between as a journey out and back; the centre pair is heard inside the circle the outer pair closes.",
    detection:
      "Windows of four successive clauses whose first content words, or whose last content words, run A B B A with A and B different. The position read — opening or landing — is named, and a window matching at both ends stands as two instances.",
    limits:
      "Only the first and last content words are read, and only across four successive clauses; a ring built from images, scenes, or a returning refrain line is a larger architecture described elsewhere.",
    counterReading:
      "Four clauses can open night, day, day, night by plain chronology — a scene crossing midnight and back — where the ring is the calendar, not a frame.",
    example: "night over the water / day over the field / day over the road / night over the gate",
  }),
  form({
    id: "contrast-pair",
    family: "antithesis",
    name: "Contrast pair",
    classicalName: "antithesis (Greek: setting against), by opposed terms",
    certainty: "candidate-meaning",
    tradition: "oratory, sermon, and song: opposed terms set side by side so each is heard against its contrary",
    definition:
      "The two poles of a catalogued contrast pair — light and dark, rise and fall — stand within one clause or across successive clauses.",
    effect:
      "The opposition sharpens both sides: each term is heard against its contrary, and the nearness makes the contrast feel weighed rather than merely mentioned.",
    detection:
      "Poles are matched by their stated forms and light spelling variants against a curated catalog the writer can extend or trim. Pole order, the forms as written, and the distance in clauses are named. A pair standing in both of two successive clauses reads as two within-clause instances, not a third across them.",
    limits:
      "The catalog is a starting vocabulary, not the language: opposition built from unlisted terms passes unseen until the writer adds the pair, and a listed pair can stand in plain inventory — black shoes, white shirt — with no opposed ideas attached.",
    counterReading:
      "The two poles may be plain description of a scene that happens to hold both — a dark room, a lit doorway — where the contrast is the world's, not the sentence's.",
    example: "we asked for light and learned the dark by name",
  }),
  form({
    id: "contrast-construction",
    family: "antithesis",
    name: "Contrast construction",
    classicalName: "antithesis by construction: not this, but that",
    certainty: "candidate-meaning",
    tradition: "argument and aphorism: the construction that sets one term down and lifts another in its place",
    definition:
      "A contrast construction stands in a line — \"not … but …\", \"either … or …\", \"neither … nor …\", \"rather … than …\", \"instead of\", or \"versus\" setting two terms against each other.",
    effect:
      "The construction does the weighing in the open: one side is refused or offered, the other is taken, and the listener hears the choice being made.",
    detection:
      "Constructions are matched over a line's word stream inside their stated gaps, so a construction split by commas still reads as one shape. The first standing of each construction in a line is read; the clauses it spans are named.",
    limits:
      "The construction is observed; whether the terms it joins truly oppose is meaning. \"Not tired but hungry\" weighs two plain states, and a second standing of the same construction in one line passes unlisted.",
    counterReading:
      "The construction may be plain correction or plain listing — not Tuesday but Wednesday — where the turn is accuracy, not antithesis.",
    example: "not by force, but by patience, the gate gave way",
  }),
  form({
    id: "negation-contrast",
    family: "antithesis",
    name: "Negation contrast",
    classicalName: "antithesis by negation flip across a shared frame",
    certainty: "candidate-meaning",
    tradition: "oratory and lyric: the same frame affirmed once and refused once",
    definition:
      "Two successive clauses share an opening and a term or frame, and exactly one of them is negated, so the second clause turns the first by refusal.",
    effect:
      "The shared frame makes the negation land as a turn rather than a new topic: what was claimed is handed back with its sign reversed.",
    detection:
      "Exactly one clause carries a negation word, the clauses share an opening word, and they share a content term, a root-kin term, a parallel reading, two same-position anchors, or two shared words. A \"not … but …\" construction on the same clauses reads as the construction instead.",
    limits:
      "Negation scope is not parsed: the negation may govern a small part of its clause rather than the shared frame, and the turn may be plain correction between two speakers.",
    counterReading:
      "Successive clauses often affirm and deny by plain information — we came to listen, we did not come to lecture may be itinerary, not antithesis — and the arrangement stands either way.",
    example: "we came to listen / we did not come to lecture",
  }),
  form({
    id: "balanced-antithesis",
    family: "antithesis",
    name: "Balanced antithesis",
    classicalName: "antithesis in parallel members: opposition inside a matching frame",
    certainty: "candidate-meaning",
    tradition: "classical oratory and the balanced couplet: opposed ideas weighed in matching clauses",
    definition:
      "A contrast pair stands across successive clauses that also read as parallel, so the opposed poles occupy matching slots in a shared frame.",
    effect:
      "The matching frame makes the opposition feel weighed on a balance: everything holds still except the pole that changes, so the contrast carries the whole clause.",
    detection:
      "The same successive clauses carry both a contrast-pair instance and a parallel reading; balanced antithesis names the combination, and the pair and parallelism instances stand beside it in their own readings.",
    limits:
      "The frame is read from anchors and skeletons, not a parse, and the opposition is the writer's reading; a matching frame around two plain states stands here beside a weighed antithesis.",
    counterReading:
      "A form being filled in twice — morning light, evening dark in a weather log — wears the same balance with no weighing intended.",
    example: "we asked for light in the morning / we prayed for dark in the evening",
  }),
  form({
    id: "frame-parallelism",
    family: "parallelism",
    name: "Frame parallelism",
    classicalName: "parallelismus (Greek: beside one another), held by repeated words",
    certainty: "observed-shape",
    tradition: "oratory, sermon, rap, and song: successive clauses built on one frame so their contents line up slot by slot",
    definition:
      "Successive clauses share a frame held by repeated words: a shared opening of two or more words, or same-position anchors including a content word with the skeleton largely agreeing — or the clauses repeat in full, named as exact.",
    effect:
      "Matching frames make likeness and difference easy to hear at once; the ear compares the words that change because the structure around them holds still.",
    detection:
      "Same-position anchors, shared opening and ending, skeleton agreement, and varying slots are read over successive clauses inside the stated length difference. Anchors and varying words are named slot by slot.",
    limits:
      "Anchors are exact words at exact positions: a frame held by synonyms, pronouns trading places, or a dropped article shifting every slot can pass unseen or read as skeleton parallelism instead.",
    counterReading:
      "Successive clauses about one subject share openings and anchors by grammar alone — she opened, she closed — where the frame is the topic continuing, not a matching design.",
    example: "she opened the gate for the morning / she closed the gate for the night",
  }),
  form({
    id: "skeleton-parallelism",
    family: "parallelism",
    name: "Skeleton parallelism",
    classicalName: "isocolon by structure: the same grammatical skeleton in other words",
    certainty: "candidate-meaning",
    tradition: "balanced prose and the couplet: members matching in structure while their words change",
    definition:
      "Successive clauses share a function-word skeleton — the same pattern of pronouns, articles, prepositions, auxiliaries, and content slots — with few or no content anchors holding the frame.",
    effect:
      "The structure rhymes while the words do not, so the likeness is felt as shape rather than heard as repetition.",
    detection:
      "Word classes from spelling and a function-word table agree at every position, the clauses run at least four words, and at least one word anchors the pair. The skeleton is named so the writer can weigh the match.",
    limits:
      "There is no part-of-speech parser here: content slots are one class, so clauses with different grammar can share a skeleton, and truly parallel clauses with different function words pass unseen.",
    counterReading:
      "Ordinary English clauses share skeletons constantly — the river remembers the road, the lantern follows the shadow may be two plain statements that happen to fit one mould.",
    example: "the river remembers the road / the lantern follows the shadow",
  }),
  form({
    id: "isocolon",
    family: "parallelism",
    name: "Isocolon",
    classicalName: "isocolon (Greek: equal members)",
    certainty: "observed-shape",
    tradition: "classical oratory: parallel members matched in length, so neither side outweighs the other",
    definition:
      "Two successive parallel clauses match exactly in word count, at least three words each.",
    effect:
      "Equal members feel weighed and settled; the balance itself can carry the sense that the two sides belong together.",
    detection:
      "A parallel pair whose member word counts are equal. The isocolon instance names the combination; the frame or skeleton instance stands beside it.",
    limits:
      "Word count is the ruler, not syllables, stress, or breath: members equal in words can be unequal in the mouth, and members equal in the mouth can differ by a word here.",
    counterReading:
      "Short successive clauses match in length by chance constantly; equality of count alone, without the parallel frame, is not read here at all.",
    example: "we carried water home / we carried fire home",
  }),
  form({
    id: "parallel-series",
    family: "parallelism",
    name: "Parallel series",
    classicalName: "tricolon and its longer kin: three or more matching members",
    certainty: "observed-shape",
    tradition: "oratory and song: the series that sets a pattern, completes it, and can keep building past it",
    definition:
      "Three or more successive clauses stand pairwise parallel, read as one series with its member lengths moving evenly, ascending, descending, or mixed.",
    effect:
      "Three is the smallest series that sets a pattern and then completes it; members that grow are often heard as a build, members that shrink as a landing.",
    detection:
      "Maximal runs of successive parallel pairs. Member word counts, the length movement, the anchors every member shares, and the varying words are named. A longer series is never trimmed down to three and called a triad; the triad shape matches exactly three.",
    limits:
      "One weak link ends the run: a series whose middle member changes frame reads as two pairs, and a list of short members without parallel structure is a series of another kind, read elsewhere.",
    counterReading:
      "A run of matching clauses may be a list's habit or a form being filled in, where the pattern is furniture and each member is only the next item.",
    example: "we carried water / we carried fire / we carried home",
  }),
];

export const CHIASMUS_FORM_IDS: readonly ChiasmusFormId[] = CHIASMUS_FORMS.map(
  (entry) => entry.id,
);

export function getChiasmusForm(id: string): ChiasmusForm | null {
  return CHIASMUS_FORMS.find((entry) => entry.id === id) ?? null;
}

export function chiasmusFamilyOfForm(id: ChiasmusFormId): ChiasmusFamilyId {
  return getChiasmusForm(id)?.family ?? "chiasmus";
}

/* ------------------------------------------------------------------ */
/* Contrast-pair catalog                                               */
/* ------------------------------------------------------------------ */

export interface ContrastPair {
  id: string;
  /** Display name, e.g. "light / dark". */
  name: string;
  origin: "catalog" | "writer-added";
  /** The ground the opposition is drawn from, e.g. "light and time". */
  domain: string;
  /** Forms carrying the first pole; the first is the pole's name. */
  poleAForms: readonly string[];
  /** Forms carrying the second pole; the first is the pole's name. */
  poleBForms: readonly string[];
  /** The opposition this pair can carry, in plain language. */
  reading: string;
  /** The plain reading that stands against antithesis here. */
  counterReading: string;
  provenance: Provenance;
}

type PairRow = readonly [
  id: string,
  domain: string,
  poleA: readonly string[],
  poleB: readonly string[],
  reading: string,
];

const PAIR_COUNTER =
  "The two poles may stand in plain description, inventory, or chronology, with no opposed ideas weighed against each other.";

const PAIR_ROWS: readonly PairRow[] = [
  ["light-dark", "light and time", ["light", "lights", "lit"], ["dark", "darkness", "darkened"], "Illumination set against its absence; knowledge and ignorance often travel under these names."],
  ["day-night", "light and time", ["day", "days", "daylight"], ["night", "nights", "nightfall"], "The waking half set against the sleeping half; labour and rest, showing and hiding."],
  ["dawn-dusk", "light and time", ["dawn", "sunrise"], ["dusk", "sunset", "sundown"], "The day's two thresholds set against each other; beginning and ending in one image."],
  ["life-death", "life and death", ["life", "lives", "living"], ["death", "deaths", "dying"], "The largest opposition the catalog carries; every smaller contrast can be heard inside it."],
  ["birth-death", "life and death", ["birth", "born"], ["death", "deaths", "dying"], "Entrance set against exit; a whole span weighed by its two ends."],
  ["love-hate", "feeling", ["love", "loved", "loving"], ["hate", "hated", "hating", "hatred"], "Attachment set against aversion, in the same grammar and often the same sentence."],
  ["joy-sorrow", "feeling", ["joy", "joyful"], ["sorrow", "sorrows", "sorrowful", "grief"], "Gladness set against grief; the two weathers of a life."],
  ["hope-despair", "feeling", ["hope", "hoped", "hopeful"], ["despair", "despaired", "despairing"], "Expectation set against its collapse; the future weighed two ways."],
  ["courage-fear", "feeling", ["courage", "bravery"], ["fear", "feared", "fearful"], "Standing firm set against shrinking back."],
  ["laugh-cry", "feeling", ["laugh", "laughed", "laughter"], ["cry", "cried", "crying", "weep", "wept"], "The body's two releases set against each other."],
  ["rise-fall", "motion and fortune", ["rise", "rose", "risen", "rising"], ["fall", "fell", "fallen", "falling"], "Ascent set against descent, of bodies, fortunes, and empires."],
  ["high-low", "place and degree", ["high", "higher", "highest"], ["low", "lower", "lowest"], "Elevation set against depth, in place, pitch, and standing."],
  ["above-below", "place and degree", ["above"], ["below", "beneath"], "Over set against under; heaven and earth in prepositions."],
  ["north-south", "place and degree", ["north", "northern"], ["south", "southern"], "Two directions set against each other; home and away often hide inside them."],
  ["east-west", "place and degree", ["east", "eastern"], ["west", "western"], "Sunrise direction set against sunset direction."],
  ["near-far", "place and degree", ["near", "nearer", "nearest"], ["far", "farther", "farthest"], "Closeness set against distance, of place and of feeling."],
  ["inside-outside", "place and degree", ["inside", "inner"], ["outside", "outer"], "The enclosed set against the exposed; belonging and exile."],
  ["beginning-end", "time", ["beginning", "beginnings", "begin", "began"], ["end", "ends", "ended", "ending"], "Opening set against closing; a span weighed by its edges."],
  ["first-last", "time", ["first"], ["last"], "Priority set against finality; rank and time in two words."],
  ["past-future", "time", ["past"], ["future"], "What is settled set against what is not yet; memory against expectation."],
  ["early-late", "time", ["early", "earlier"], ["late", "later"], "Before the hour set against after it; readiness against delay."],
  ["always-never", "time", ["always"], ["never"], "Permanence set against refusal; the two absolutes of time."],
  ["hot-cold", "weather and body", ["hot", "heat"], ["cold", "colder", "coldest"], "Heat set against its absence, of weather, temper, and welcome."],
  ["fire-ice", "weather and body", ["fire", "flame", "flames"], ["ice", "frost"], "Burning set against freezing; passion and numbness in elements."],
  ["sun-moon", "light and time", ["sun", "sunlight"], ["moon", "moonlight"], "The two lights set against each other, ruling different halves of the day."],
  ["summer-winter", "weather and body", ["summer"], ["winter"], "The year's warm pole set against its cold pole; plenty and scarcity."],
  ["calm-storm", "weather and body", ["calm", "calmed"], ["storm", "storms", "stormy"], "Stillness set against upheaval, in weather and in temper."],
  ["wet-dry", "weather and body", ["wet"], ["dry", "dried"], "Soaked set against parched; flood and drought."],
  ["war-peace", "society", ["war", "wars", "warfare"], ["peace", "peaceful"], "Conflict set against settlement; the public form of opposition."],
  ["win-lose", "society", ["win", "won", "winning", "victory"], ["lose", "lost", "losing", "defeat"], "Prevailing set against being beaten; outcome weighed two ways."],
  ["give-take", "society", ["give", "gave", "given", "giving"], ["take", "took", "taken", "taking"], "Offering set against seizing; generosity and appetite."],
  ["friend-enemy", "society", ["friend", "friends", "friendship"], ["enemy", "enemies"], "Ally set against opponent; loyalty weighed against threat."],
  ["master-servant", "society", ["master", "masters"], ["servant", "servants"], "Command set against service; power in two roles."],
  ["rich-poor", "society", ["rich", "riches", "wealth"], ["poor", "poverty"], "Plenty set against want; standing measured in goods."],
  ["free-captive", "society", ["free", "freed", "freedom"], ["captive", "captives", "captivity", "chains"], "Liberty set against bondage, literal and otherwise."],
  ["saint-sinner", "society", ["saint", "saints"], ["sinner", "sinners"], "The exemplary set against the fallen; judgment in two names."],
  ["heaven-hell", "society", ["heaven", "heavens"], ["hell"], "The highest reward set against the lowest punishment."],
  ["truth-lie", "speech and knowledge", ["truth", "true"], ["lie", "lies", "lied", "lying", "falsehood"], "What holds set against what deceives; speech weighed by its honesty."],
  ["silence-noise", "speech and knowledge", ["silence", "silent"], ["noise", "noises", "noisy"], "Withheld sound set against sound let loose."],
  ["speak-listen", "speech and knowledge", ["speak", "spoke", "speaking", "talk", "talked"], ["listen", "listened", "listening", "hear", "heard"], "Sending words set against receiving them; the two halves of conversation."],
  ["question-answer", "speech and knowledge", ["question", "questions", "asked"], ["answer", "answers", "answered"], "Asking set against settling; inquiry and resolution."],
  ["remember-forget", "speech and knowledge", ["remember", "remembered"], ["forget", "forgot", "forgotten"], "Keeping set against losing, in memory."],
  ["awake-asleep", "body and state", ["awake", "waking", "woke"], ["asleep", "sleep", "sleeping", "slept"], "Consciousness set against its nightly surrender."],
  ["dream-reality", "body and state", ["dream", "dreams", "dreamed", "dreaming"], ["reality", "real"], "The imagined set against the actual; wish weighed against fact."],
  ["strong-weak", "body and state", ["strong", "stronger", "strength"], ["weak", "weaker", "weakness"], "Force set against frailty, of body, argument, and resolve."],
  ["young-old", "body and state", ["young", "youth"], ["old", "older", "oldest", "age"], "Beginning of life set against its later years."],
  ["new-old", "body and state", ["new", "newer"], ["old", "older", "oldest"], "The fresh set against the worn; arrival against survival."],
  ["empty-full", "body and state", ["empty", "emptied", "emptiness"], ["full", "filled", "fullness"], "Absence set against abundance, in vessels and in lives."],
  ["lost-found", "body and state", ["lost", "losing"], ["found", "finding"], "Missing set against recovered; the turn of a search."],
  ["wound-heal", "body and state", ["wound", "wounds", "wounded"], ["heal", "healed", "healing"], "Harm set against repair, in body and in story."],
  ["break-mend", "making and undoing", ["break", "broke", "broken", "breaking"], ["mend", "mended", "mending", "repair", "repaired"], "Undoing set against making whole."],
  ["build-destroy", "making and undoing", ["build", "built", "building"], ["destroy", "destroyed", "destruction"], "Making set against unmaking, at the scale of houses and cities."],
  ["open-close", "making and undoing", ["open", "opened", "opening"], ["close", "closed", "closing", "shut"], "Admission set against exclusion; doors, gates, and arguments."],
  ["come-go", "motion and fortune", ["come", "came", "coming"], ["go", "went", "going", "gone"], "Arrival set against departure; the two directions of every journey."],
  ["stay-leave", "motion and fortune", ["stay", "stayed", "staying"], ["leave", "left", "leaving"], "Remaining set against going; loyalty and departure."],
  ["gain-loss", "motion and fortune", ["gain", "gained"], ["loss", "losses"], "Increase set against diminishment, weighed in one ledger."],
  ["black-white", "colour and kind", ["black"], ["white"], "The two ends of shade set against each other, and every certainty named after them."],
  ["sweet-bitter", "colour and kind", ["sweet", "sweetness"], ["bitter", "bitterness"], "Pleasure set against its sharp contrary, in taste and in memory."],
  ["soft-hard", "colour and kind", ["soft", "softly"], ["hard", "hardly"], "Yielding set against resisting, in touch and in temper."],
  ["loud-quiet", "colour and kind", ["loud", "loudly"], ["quiet", "quietly"], "Volume set against hush; insistence and restraint."],
  ["fast-slow", "colour and kind", ["fast", "faster"], ["slow", "slower", "slowly"], "Speed set against deliberation."],
  ["everything-nothing", "measure", ["everything", "all"], ["nothing", "none"], "Totality set against absence; the widest measure the catalog carries."],
];

export const CONTRAST_PAIRS: readonly ContrastPair[] = PAIR_ROWS.map(
  ([id, domain, poleAForms, poleBForms, reading]) => ({
    id,
    name: `${poleAForms[0]} / ${poleBForms[0]}`,
    origin: "catalog" as const,
    domain,
    poleAForms,
    poleBForms,
    reading,
    counterReading: PAIR_COUNTER,
    provenance: CHIASMUS_CATALOG_PROVENANCE,
  }),
);

export const CONTRAST_PAIR_IDS: readonly string[] = CONTRAST_PAIRS.map(
  (pair) => pair.id,
);

export function getContrastPair(id: string): ContrastPair | null {
  return CONTRAST_PAIRS.find((pair) => pair.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Contrast constructions                                              */
/* ------------------------------------------------------------------ */

export interface ContrastConstruction {
  id: string;
  name: string;
  /** Opening wording of the construction, normalized. */
  first: string;
  /** Closing wording, or null where the construction is one phrase. */
  second: string | null;
  /** Widest word distance from first to second that still reads. */
  maxGapWords: number;
  reading: string;
  counterReading: string;
  provenance: Provenance;
}

const CONSTRUCTION_COUNTER =
  "The construction may be plain correction, listing, or scheduling, where the turn is accuracy rather than antithesis.";

function construction(
  partial: Omit<ContrastConstruction, "counterReading" | "provenance">,
): ContrastConstruction {
  return {
    ...partial,
    counterReading: CONSTRUCTION_COUNTER,
    provenance: CHIASMUS_CATALOG_PROVENANCE,
  };
}

export const CONTRAST_CONSTRUCTIONS: readonly ContrastConstruction[] = [
  construction({
    id: "not-but",
    name: "not … but …",
    first: "not",
    second: "but",
    maxGapWords: 10,
    reading: "One term refused and another lifted in its place; the classic weighing construction.",
  }),
  construction({
    id: "either-or",
    name: "either … or …",
    first: "either",
    second: "or",
    maxGapWords: 12,
    reading: "Two sides offered as the whole field; choice framed as exhausting the options.",
  }),
  construction({
    id: "neither-nor",
    name: "neither … nor …",
    first: "neither",
    second: "nor",
    maxGapWords: 12,
    reading: "Both sides refused together; the field cleared by double negation.",
  }),
  construction({
    id: "rather-than",
    name: "rather … than …",
    first: "rather",
    second: "than",
    maxGapWords: 6,
    reading: "Preference stated as a weighing; one side chosen over the other in the open.",
  }),
  construction({
    id: "instead-of",
    name: "instead of",
    first: "instead",
    second: "of",
    maxGapWords: 1,
    reading: "Substitution named outright; what stands here stands in another's place.",
  }),
  construction({
    id: "versus",
    name: "versus",
    first: "versus",
    second: null,
    maxGapWords: 0,
    reading: "Two terms set against each other by name, with a word standing on each side.",
  }),
];

export const CONTRAST_CONSTRUCTION_IDS: readonly string[] =
  CONTRAST_CONSTRUCTIONS.map((entry) => entry.id);

export function getContrastConstruction(
  id: string,
): ContrastConstruction | null {
  return CONTRAST_CONSTRUCTIONS.find((entry) => entry.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Framing catalog                                                     */
/* ------------------------------------------------------------------ */

/** How framing wording asks an arrangement to be taken. */
export type ChiasmusFramingStance =
  | "contrast-announced"
  | "reversal-announced"
  | "balance-announced"
  | "choice-framing"
  | "refusal-of-balance"
  | "named-form"
  | "none";

export const CHIASMUS_FRAMING_STANCES: readonly ChiasmusFramingStance[] = [
  "contrast-announced",
  "reversal-announced",
  "balance-announced",
  "choice-framing",
  "refusal-of-balance",
  "named-form",
  "none",
];

export interface ChiasmusFramingSignal {
  id: string;
  /** Display name, usually the first wording. */
  name: string;
  stance: ChiasmusFramingStance;
  origin: "catalog" | "writer-added";
  /** Wordings that carry this signal; inflections gather. */
  forms: readonly string[];
  /** The framing this signal can carry, in plain language. */
  reading: string;
  /** The plain reading that stands against framing here. */
  counterReading: string;
  provenance: Provenance;
}

const STANCE_COUNTER: Record<ChiasmusFramingStance, string> = {
  "contrast-announced":
    "The wording may introduce plain addition or a change of topic, with no opposed ideas weighed after it.",
  "reversal-announced":
    "The wording may describe a physical turning — a coat, a car, a page — with no arrangement of terms reversing after it.",
  "balance-announced":
    "The wording may describe literal placement, two things standing near each other, with no weighing of opposed terms.",
  "choice-framing":
    "The wording may be plain decision talk about errands or menus, with no antithesis built on the choice.",
  "refusal-of-balance":
    "The wording may be plain resolve about an act, not about terms; and a refused middle is often where a piece quietly stands.",
  "named-form":
    "The form word may stand in plain description, a title, or talk about another piece, naming a form this piece does not use; a mirror may be a fixture.",
  none: "The wording may stand exactly as written, with no arrangement framed.",
};

type FramingRow = readonly [
  id: string,
  stance: ChiasmusFramingStance,
  forms: readonly string[],
  reading: string,
];

const FRAMING_ROWS: readonly FramingRow[] = [
  // Contrast announced: the turn named as it happens.
  ["on-the-other-hand", "contrast-announced", ["on the other hand", "on one hand"], "A second side announced; whatever follows is framed as the weighing's other pan."],
  ["by-contrast", "contrast-announced", ["by contrast", "in contrast", "in comparison"], "Contrast named outright; the next clause is framed against the last."],
  ["whereas", "contrast-announced", ["whereas"], "The legal turn: two states set against each other in one breath."],
  ["but-then", "contrast-announced", ["but then", "and yet"], "A turn announced mid-thought; the arrangement is framed as reconsideration."],
  ["opposite", "contrast-announced", ["the opposite", "opposites", "opposite"], "Opposition named; terms are framed as poles of one axis."],
  ["two-sides", "contrast-announced", ["two sides", "both sides", "the other side"], "Sides named; the piece is framed as holding more than one of them."],
  // Reversal announced: the crossing named.
  ["other-way-round", "reversal-announced", ["the other way round", "the other way around", "other way round", "other way around"], "Reversal announced; terms are framed as trading places."],
  ["turn-it-around", "reversal-announced", ["turn it around", "turn around", "turned around"], "A turning demanded or reported; the arrangement is framed as a flip."],
  ["in-reverse", "reversal-announced", ["in reverse", "backwards", "backward"], "Reverse order named; succession itself is framed as running back."],
  ["flip-it", "reversal-announced", ["flip it", "flipped", "upside down"], "A flip announced; top and bottom are framed as trading places."],
  ["back-to-front", "reversal-announced", ["back to front", "front to back"], "Order itself named as reversed; the sequence is the subject."],
  // Balance announced: the weighing pictured.
  ["side-by-side", "balance-announced", ["side by side"], "Terms pictured standing together; comparison is framed as placement."],
  ["face-to-face", "balance-announced", ["face to face"], "Opposition pictured as encounter; the poles are framed as meeting."],
  ["either-way", "balance-announced", ["either way", "both ways", "one way or the other"], "Both directions held at once; the balance is framed as undecided or complete."],
  ["in-balance", "balance-announced", ["in balance", "evenly matched", "neck and neck"], "Balance named; neither side is framed as outweighing the other."],
  ["weigh", "balance-announced", ["weigh", "weighed", "weighing", "on balance"], "Weighing pictured; terms are framed as pans of a scale."],
  // Choice framing: the listener handed the weighing.
  ["choose", "choice-framing", ["choose", "choosing", "choice", "decide", "decision"], "A choice named; opposed terms are framed as options to settle."],
  ["which-one", "choice-framing", ["which one", "which way"], "The weighing handed to the listener as a question."],
  ["between", "choice-framing", ["torn between", "caught between", "stuck between"], "A position between poles named; the speaker is framed inside the contrast."],
  // Refusal of balance: the middle refused, which frames it.
  ["all-or-nothing", "refusal-of-balance", ["all or nothing"], "The middle refused outright; terms are framed as total alternatives."],
  ["no-middle-ground", "refusal-of-balance", ["no middle ground", "no in between", "no in-between"], "The middle refused by name; balance is framed as unavailable."],
  ["take-it-or-leave-it", "refusal-of-balance", ["take it or leave it"], "Choice narrowed to acceptance or refusal; weighing is framed as over."],
  ["with-us-or-against-us", "refusal-of-balance", ["with us or against us", "for us or against us"], "Allegiance framed as two poles with no third place to stand."],
  // Named form: the form word standing in the text.
  ["mirror", "named-form", ["mirror", "mirrored", "reflection"], "The form named in the text; reversals are framed as reflections."],
  ["chiasmus", "named-form", ["chiasmus", "antimetabole"], "The classical name standing in the text as framing."],
  ["antithesis", "named-form", ["antithesis", "antithetical"], "The classical name standing in the text as framing."],
  ["parallel", "named-form", ["parallel", "parallels"], "The form named in the text; matching members are framed as parallels."],
  ["balance", "named-form", ["balance", "balanced"], "Balance named as a quality; arrangements are framed as weighed."],
];

export const CHIASMUS_FRAMING_SIGNALS: readonly ChiasmusFramingSignal[] =
  FRAMING_ROWS.map(([id, stance, forms, reading]) => ({
    id,
    name: forms[0] ?? id,
    stance,
    origin: "catalog" as const,
    forms,
    reading,
    counterReading: STANCE_COUNTER[stance],
    provenance: CHIASMUS_CATALOG_PROVENANCE,
  }));

export const CHIASMUS_FRAMING_SIGNAL_IDS: readonly string[] =
  CHIASMUS_FRAMING_SIGNALS.map((signal) => signal.id);

export function getChiasmusFramingSignal(
  id: string,
): ChiasmusFramingSignal | null {
  return CHIASMUS_FRAMING_SIGNALS.find((signal) => signal.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Word helpers                                                        */
/* ------------------------------------------------------------------ */

/**
 * Function words: articles, pronouns, prepositions, auxiliaries,
 * and conjunctions. A content word is any word outside the list;
 * mirrors and contrast poles are read over content words, while
 * skeletons keep function words as their pattern.
 */
export const CHIASMUS_FUNCTION_WORDS: readonly string[] = [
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
  "why", "how", "oh", "o", "either", "neither", "rather", "instead",
  "versus", "vs",
];

const FUNCTION_WORD_SET = new Set(CHIASMUS_FUNCTION_WORDS);

export const CHIASMUS_NEGATION_WORDS: readonly string[] = [
  "not", "no", "never", "none", "nobody", "nothing", "nowhere",
  "neither", "nor",
];

const NEGATION_SET = new Set(CHIASMUS_NEGATION_WORDS);

/** Lowercase a word, straighten apostrophes, strip a possessive. */
export function normalizeChiasmusWord(word: string): string {
  return word
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/^'+|'+$/g, "")
    .replace(/'s$/, "");
}

/** Normalized words of a text: case and punctuation set aside. */
export function normalizeChiasmusWords(text: string): string[] {
  const matches =
    text.match(/[A-Za-zÀ-ÖØ-öø-ÿ]+(?:['’][A-Za-zÀ-ÖØ-öø-ÿ]+)?/g) ?? [];
  return matches.map(normalizeChiasmusWord).filter((word) => word.length > 0);
}

/**
 * Candidate base forms for a word, most literal first. Two
 * different surface words read as one root when their candidate
 * bases meet under the guards in the matching code, so "loved"
 * gathers with "love" while a derived kin word stays apart.
 */
export function chiasmusWordBases(word: string): string[] {
  const normalized = normalizeChiasmusWord(word);
  const bases = new Set<string>([normalized]);
  if (normalized.endsWith("ies") && normalized.length > 4) {
    bases.add(`${normalized.slice(0, -3)}y`);
  }
  if (normalized.endsWith("ied") && normalized.length > 4) {
    bases.add(`${normalized.slice(0, -3)}y`);
  }
  if (normalized.endsWith("ing") && normalized.length > 5) {
    bases.add(normalized.slice(0, -3));
    bases.add(`${normalized.slice(0, -3)}e`);
    if (normalized.endsWith("ying")) bases.add(`${normalized.slice(0, -4)}ie`);
  }
  if (normalized.endsWith("ed") && normalized.length > 4) {
    bases.add(normalized.slice(0, -2));
    bases.add(normalized.slice(0, -1));
  }
  if (normalized.endsWith("es") && normalized.length > 4) {
    bases.add(normalized.slice(0, -2));
  }
  if (normalized.endsWith("s") && normalized.length > 3) {
    bases.add(normalized.slice(0, -1));
  }
  if (normalized.endsWith("er") && normalized.length > 5) {
    bases.add(normalized.slice(0, -2));
    bases.add(normalized.slice(0, -1));
  }
  if (normalized.endsWith("est") && normalized.length > 6) {
    bases.add(normalized.slice(0, -3));
    bases.add(normalized.slice(0, -2));
  }
  return [...bases].filter((base) => base.length >= 2);
}

const DERIVED_SUFFIXES: readonly string[] = [
  "ly", "less", "ful", "ness", "ish", "some",
];

/**
 * Whether two different surface words belong to one root family.
 * Inflections gather by shared candidate bases; a derived kin
 * word built by suffix ("heartless" from "heart") does not.
 */
export function chiasmusWordsShareRoot(a: string, b: string): boolean {
  const first = normalizeChiasmusWord(a);
  const second = normalizeChiasmusWord(b);
  if (!first || !second || first === second) return false;
  for (const suffix of DERIVED_SUFFIXES) {
    if (first === second + suffix || second === first + suffix) return false;
  }
  const firstBases = new Set(chiasmusWordBases(first));
  return chiasmusWordBases(second).some(
    (base) => base.length >= 3 && firstBases.has(base),
  );
}

/** The shared candidate base of two root-kin words, or null. */
export function chiasmusSharedRoot(a: string, b: string): string | null {
  if (!chiasmusWordsShareRoot(a, b)) return null;
  const firstBases = new Set(chiasmusWordBases(a));
  const shared = chiasmusWordBases(b).filter(
    (base) => base.length >= 3 && firstBases.has(base),
  );
  shared.sort((x, y) => y.length - x.length || (x < y ? -1 : 1));
  return shared[0] ?? null;
}

/** Whether a normalized word carries content outside the function list. */
export function isChiasmusContentWord(word: string): boolean {
  const normalized = normalizeChiasmusWord(word);
  return normalized.length > 0 && !FUNCTION_WORD_SET.has(normalized);
}

/** Whether a normalized word negates. */
export function isChiasmusNegation(word: string): boolean {
  const normalized = normalizeChiasmusWord(word);
  return NEGATION_SET.has(normalized) || normalized.endsWith("n't");
}

/** A name as a signal or pair id: normalized words joined with hyphens. */
export function chiasmusIdForName(name: string): string {
  return normalizeChiasmusWords(name).join("-");
}

const PRONOUNS: ReadonlySet<string> = new Set(
  "i you he she it we they me him her us them my your his its our their mine yours ours theirs this that these those who whom what which".split(" "),
);
const ARTICLES: ReadonlySet<string> = new Set(["the", "a", "an"]);
const PREPOSITIONS: ReadonlySet<string> = new Set(
  "of to in on at for with by from into onto upon over under through between among against before after behind beyond within without about around across along toward towards off per via".split(" "),
);
const AUXILIARIES: ReadonlySet<string> = new Set(
  "am is are was were be been being do does did have has had will would shall should can could may might must".split(" "),
);
const CONJUNCTIONS: ReadonlySet<string> = new Set(
  "and but or nor yet so if when while because although though unless until as than either neither".split(" "),
);

/**
 * Skeleton class of one normalized word, from spelling and function
 * tables. This is a spelling pattern, not a part of speech: the
 * -ing/-ed/-ly endings share a class because they often mark the
 * same slot in matching clauses.
 */
export function chiasmusWordClass(word: string): string {
  const normalized = normalizeChiasmusWord(word);
  if (isChiasmusNegation(normalized)) return "negation";
  if (PRONOUNS.has(normalized)) return "pronoun";
  if (ARTICLES.has(normalized)) return "article";
  if (PREPOSITIONS.has(normalized)) return "preposition";
  if (AUXILIARIES.has(normalized)) return "auxiliary";
  if (CONJUNCTIONS.has(normalized)) return "conjunction";
  if (normalized.length > 4 && normalized.endsWith("ing")) return "content-ing";
  if (normalized.length > 3 && normalized.endsWith("ed")) return "content-ed";
  if (normalized.length > 3 && normalized.endsWith("ly")) return "content-ly";
  return "content";
}

/** The skeleton of a clause's words: classes in place, space-joined. */
export function chiasmusSkeleton(words: readonly string[]): string {
  return words.map(chiasmusWordClass).join(" ");
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface ChiasmusLineInput {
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

export interface AdditionalContrastPairInput {
  /** The writer's name for the pair; defaults to "poleA / poleB". */
  name?: string;
  /** Forms carrying the first pole; the first is the pole's name. */
  poleAForms: readonly string[];
  /** Forms carrying the second pole; the first is the pole's name. */
  poleBForms: readonly string[];
  /** The ground the opposition is drawn from, where stated. */
  domain?: string;
  /** The writer's reading, where stated. */
  reading?: string;
}

export interface AdditionalChiasmusFramingSignal {
  /** The writer's name for the signal, as stated. */
  name: string;
  /** Wordings that carry it. When absent, the name itself is read. */
  forms?: readonly string[];
  /** Stance where the writer states one; default contrast-announced. */
  stance?: ChiasmusFramingStance;
  /** The writer's reading, where stated. */
  reading?: string;
}

export interface DeclaredChiasmusFigure {
  /** The writer's name for the declared figure, as stated. */
  name: string;
  /** Term wordings. When absent, the name itself is the one form read. */
  forms?: readonly string[];
  /** The form, where the writer states one. */
  formId?: ChiasmusFormId;
  /** The family, where the writer states one instead of a form. */
  family?: ChiasmusFamilyId;
  /** A stated instance count, where the writer gives one. */
  expectedInstanceCount?: number;
}

export interface ChiasmusDepthObjectInput {
  lines: readonly (string | ChiasmusLineInput)[];
  /** Widest distance between mirror terms in one clause. Default 8. */
  maxMirrorSpanWords?: number;
  /** Widest member-length difference a parallel pair may carry. Default 2. */
  maxLengthDifference?: number;
  /**
   * Neighbouring written lines across which framing still reads
   * as standing beside an instance. Default 1.
   */
  framingLineWindow?: number;
  /** Forms set aside entirely, by catalog id. */
  excludedFormIds?: readonly string[];
  /** Contrast pairs the writer adds at their own poles. */
  additionalContrastPairs?: readonly AdditionalContrastPairInput[];
  /** Catalog contrast pairs set aside, by id. */
  excludedContrastPairIds?: readonly string[];
  /** Framing signals the writer adds at their own wording. */
  additionalFramingSignals?: readonly AdditionalChiasmusFramingSignal[];
  /** Catalog framing signals set aside, by id. */
  excludedFramingSignalIds?: readonly string[];
  /** Figures the writer declares, read against the page. */
  declaredFigures?: readonly DeclaredChiasmusFigure[];
}

/** Lines as an input object, a bare line list, or one text block. */
export type ChiasmusDepthInput =
  | string
  | readonly string[]
  | ChiasmusDepthObjectInput;

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

export interface ChiasmusWrittenLine {
  /** 0-based index among written (non-blank, non-header) lines read. */
  writtenIndex: number;
  /** 0-based index in the input as supplied, blanks and headers kept. */
  sourceLineIndex: number;
  text: string;
  voice: string | null;
  section: string | null;
  stanzaIndex: number;
  wordCount: number;
  clauseCount: number;
}

export type ChiasmusScope =
  | "within-clause"
  | "successive-clauses"
  | "four-clauses"
  | "within-line"
  | "series";

export interface ChiasmusClause {
  index: number;
  writtenIndex: number;
  sourceLineIndex: number;
  indexInLine: number;
  stanzaIndex: number;
  text: string;
  words: string[];
  skeleton: string;
  separatorAfter: string | null;
  voice: string | null;
  section: string | null;
}

export type ChiasmusLengthPattern = "even" | "ascending" | "descending" | "mixed";
export type ChiasmusPoleOrder = "a-then-b" | "b-then-a";

export interface ChiasmusInstance {
  /** Deterministic id: form, clauses, and terms. */
  id: string;
  formId: ChiasmusFormId;
  family: ChiasmusFamilyId;
  label: string;
  certainty: ChiasmusCertainty;
  scope: ChiasmusScope;
  clauseIndexes: number[];
  writtenIndexes: number[];
  /** Clause texts as written, in order. */
  unitTexts: string[];
  /** The terms the arrangement turns on, as written normalized. */
  terms: string[];
  /** What was actually seen, in plain language. */
  markers: string[];
  /** Descriptive reading of the arrangement. Never a verdict. */
  reading: string;
  /** The plain reading that stands against a figure here. */
  counterReading: string;
  voices: string[];
  sections: string[];
  stanzaIndexes: number[];
  /** Mirror term positions per clause, where the form has them. */
  positions: number[][];
  /** Widest term distance inside a clause, for mirrors; else null. */
  spanWords: number | null;
  /** Shared roots for a root mirror; empty otherwise. */
  sharedRoots: string[];
  /** Contrast pair id, for pair and balanced instances; else null. */
  contrastPairId: string | null;
  /** Pole order for a contrast pair instance; else null. */
  poleOrder: ChiasmusPoleOrder | null;
  /** Construction id, for construction instances; else null. */
  constructionId: string | null;
  /** Same-position anchor words, for parallelism; empty otherwise. */
  anchors: string[];
  /** Words standing in varying slots, for parallelism. */
  varyingWords: string[];
  /** Member word counts, for parallelism; empty otherwise. */
  memberWordCounts: number[];
  /** How member lengths move, for parallelism; else null. */
  lengthPattern: ChiasmusLengthPattern | null;
  /** Clause skeletons, for parallelism; empty otherwise. */
  skeletons: string[];
  /** The members repeat in full, for parallelism. */
  exactRepeat: boolean;
}

interface ResolvedOptions {
  maxMirrorSpanWords: number;
  maxLengthDifference: number;
  framingLineWindow: number;
  excludedFormIds: ChiasmusFormId[];
}

interface Context {
  writtenLines: ChiasmusWrittenLine[];
  clauses: ChiasmusClause[];
  instances: ChiasmusInstance[];
  framingOccurrences: ChiasmusFramingOccurrence[];
  declaredReadings: DeclaredChiasmusReading[];
  undeclaredInstances: ChiasmusInstance[];
  options: ResolvedOptions;
  notes: string[];
  wordCount: number;
  omittedLineCount: number;
  omittedWordCount: number;
  mirrorPairChecks: number;
  mirrorChecksCapped: boolean;
  writerAddedPairCount: number;
  omittedPairCount: number;
  writerAddedSignalCount: number;
  omittedSignalCount: number;
  declaredCount: number;
  omittedDeclaredCount: number;
  contrastPairs: ContrastPair[];
  framingSignals: ChiasmusFramingSignal[];
}

function isHeaderLine(line: string): boolean {
  const trimmed = line.trim();
  return /^\[[^\]]*\]$/.test(trimmed) || /^#{1,6}\s/.test(trimmed);
}

function headerLabel(line: string): string {
  const trimmed = line.trim();
  const bracket = /^\[([^\]]*)\]$/.exec(trimmed);
  if (bracket) return bracket[1].trim();
  return trimmed.replace(/^#{1,6}\s*/, "").trim();
}

function resolveObjectInput(input: ChiasmusDepthInput): ChiasmusDepthObjectInput {
  if (typeof input === "string") return { lines: input.split(/\r?\n/) };
  if (!("lines" in input)) return { lines: input };
  return input;
}

function optionInRange(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
  name: string,
  notes: string[],
): number {
  if (value === undefined) return fallback;
  if (!Number.isInteger(value) || value < min || value > max) {
    notes.push(
      `Option ${name} set aside as stated (${String(value)}); the stated ruler ${fallback} is read instead.`,
    );
    return fallback;
  }
  return value;
}

function cleanForms(
  forms: readonly string[] | undefined,
  fallback: string,
  notes: string[],
  what: string,
): string[] {
  const stated = forms && forms.length > 0 ? forms : [fallback];
  const cleaned: string[] = [];
  for (const formText of stated.slice(0, MAX_CHIASMUS_FORMS_PER_LIST)) {
    const normalized = normalizeChiasmusWords(formText).join(" ");
    if (normalized.length > 0 && !cleaned.includes(normalized)) {
      cleaned.push(normalized);
    }
  }
  if (stated.length > MAX_CHIASMUS_FORMS_PER_LIST) {
    notes.push(
      `${what} states ${stated.length} forms; the first ${MAX_CHIASMUS_FORMS_PER_LIST} are read and the rest are counted here.`,
    );
  }
  return cleaned;
}

const ABBREVIATION_DOT = "";

function splitLineClauses(text: string): { text: string; separatorAfter: string | null }[] {
  const protectedLine = text.replace(
    /\b(Mr|Mrs|Ms|Dr|St|vs|etc)\./gi,
    `$1${ABBREVIATION_DOT}`,
  );
  const segments =
    protectedLine.match(/[^,;:!?…—–.]+(?:\.\.\.|[,;:!?…—–.])?|\s-\s/g) ?? [];
  const clauses: { text: string; separatorAfter: string | null }[] = [];
  for (const segment of segments) {
    if (/^\s-\s$/.test(segment)) continue;
    const separatorMatch = /(\.\.\.|[,;:!?…—–.])$/.exec(segment.trimEnd());
    const separatorAfter = separatorMatch ? separatorMatch[1] : null;
    const clauseText = segment
      .split(ABBREVIATION_DOT)
      .join(".")
      .replace(/(\.\.\.|[,;:!?…—–.])\s*$/, "")
      .trim()
      .replace(/^["“”'‘’(\[]+|["“”'‘’)\]]+$/g, "")
      .trim();
    if (normalizeChiasmusWords(clauseText).length === 0) continue;
    clauses.push({ text: clauseText, separatorAfter });
  }
  return clauses;
}

/** Successive: next clause, same or next source line, same stanza. */
function areSuccessive(a: ChiasmusClause, b: ChiasmusClause): boolean {
  return (
    b.index === a.index + 1 &&
    b.sourceLineIndex - a.sourceLineIndex <= 1 &&
    b.stanzaIndex === a.stanzaIndex
  );
}

function uniqueSorted(values: readonly (string | null)[]): string[] {
  return [...new Set(values.filter((v): v is string => v !== null && v !== ""))].sort();
}

function lengthPatternOf(counts: readonly number[]): ChiasmusLengthPattern {
  if (counts.every((c) => c === counts[0])) return "even";
  if (counts.every((c, i) => i === 0 || c >= counts[i - 1])) return "ascending";
  if (counts.every((c, i) => i === 0 || c <= counts[i - 1])) return "descending";
  return "mixed";
}

function patternPhrase(pattern: ChiasmusLengthPattern): string {
  switch (pattern) {
    case "even":
      return "the members match in length";
    case "ascending":
      return "the members grow in length, the ascending shape often heard as a build";
    case "descending":
      return "the members shrink in length, the descending shape often heard as a landing";
    case "mixed":
      return "the member lengths move unevenly";
  }
}

/* ------------------------------------------------------------------ */
/* Parallel reading of a successive pair                               */
/* ------------------------------------------------------------------ */

interface ParallelReading {
  parallel: boolean;
  formId: "frame-parallelism" | "skeleton-parallelism" | null;
  anchors: string[];
  contentAnchors: string[];
  varyingWords: string[];
  openingWords: string[];
  endingWords: string[];
  skeletonMatches: number;
  skeletonShare: number;
  exactRepeat: boolean;
}

function sharedOpeningWords(a: ChiasmusClause, b: ChiasmusClause): string[] {
  const opening: string[] = [];
  const limit = Math.min(a.words.length, b.words.length);
  while (opening.length < limit && a.words[opening.length] === b.words[opening.length]) {
    opening.push(a.words[opening.length]);
  }
  return opening;
}

function sharedEndingWords(a: ChiasmusClause, b: ChiasmusClause): string[] {
  const ending: string[] = [];
  const limit = Math.min(a.words.length, b.words.length);
  while (
    ending.length < limit &&
    a.words[a.words.length - 1 - ending.length] ===
      b.words[b.words.length - 1 - ending.length]
  ) {
    ending.unshift(a.words[a.words.length - 1 - ending.length]);
  }
  return ending;
}

function readParallelPair(
  a: ChiasmusClause,
  b: ChiasmusClause,
  maxLengthDifference: number,
): ParallelReading {
  const none: ParallelReading = {
    parallel: false,
    formId: null,
    anchors: [],
    contentAnchors: [],
    varyingWords: [],
    openingWords: [],
    endingWords: [],
    skeletonMatches: 0,
    skeletonShare: 0,
    exactRepeat: false,
  };
  if (a.words.length < 2 || b.words.length < 2) return none;
  const lengthDifference = Math.abs(a.words.length - b.words.length);
  if (lengthDifference > maxLengthDifference) return none;

  const anchors: string[] = [];
  const varying = new Set<string>();
  let skeletonMatches = 0;
  const aligned = Math.min(a.words.length, b.words.length);
  for (let i = 0; i < aligned; i++) {
    if (a.words[i] === b.words[i]) anchors.push(a.words[i]);
    else {
      varying.add(a.words[i]);
      varying.add(b.words[i]);
    }
    if (chiasmusWordClass(a.words[i]) === chiasmusWordClass(b.words[i])) {
      skeletonMatches++;
    }
  }
  for (const word of a.words.slice(aligned)) varying.add(word);
  for (const word of b.words.slice(aligned)) varying.add(word);
  const skeletonShare = skeletonMatches / Math.max(a.words.length, b.words.length);
  const contentAnchors = anchors.filter(isChiasmusContentWord);
  const openingWords = sharedOpeningWords(a, b);
  const endingWords = sharedEndingWords(a, b);
  const exactRepeat = a.words.join(" ") === b.words.join(" ");

  const frameShape =
    exactRepeat ||
    openingWords.length >= 2 ||
    (anchors.length >= 2 && contentAnchors.length >= 1 && skeletonShare >= 0.6);
  const skeletonShape =
    !frameShape &&
    skeletonShare === 1 &&
    Math.min(a.words.length, b.words.length) >= 4 &&
    anchors.length >= 1;
  if (!frameShape && !skeletonShape) {
    // Not parallel, but the anchors still stand for neighbouring
    // readings (a negation turn across a shared frame reads them).
    return {
      ...none,
      anchors,
      contentAnchors,
      varyingWords: [...varying],
      openingWords,
      endingWords,
      skeletonMatches,
      skeletonShare,
      exactRepeat,
    };
  }
  return {
    parallel: true,
    formId: frameShape ? "frame-parallelism" : "skeleton-parallelism",
    anchors,
    contentAnchors,
    varyingWords: [...varying],
    openingWords,
    endingWords,
    skeletonMatches,
    skeletonShare,
    exactRepeat,
  };
}

/* ------------------------------------------------------------------ */
/* Context preparation: parse once, detect every form                  */
/* ------------------------------------------------------------------ */

function prepare(input: ChiasmusDepthInput): Context {
  const object = resolveObjectInput(input);
  const notes: string[] = [];
  const options: ResolvedOptions = {
    maxMirrorSpanWords: optionInRange(
      object.maxMirrorSpanWords,
      DEFAULT_CHIASMUS_MAX_MIRROR_SPAN_WORDS,
      1,
      24,
      "maxMirrorSpanWords",
      notes,
    ),
    maxLengthDifference: optionInRange(
      object.maxLengthDifference,
      DEFAULT_CHIASMUS_MAX_LENGTH_DIFFERENCE,
      0,
      6,
      "maxLengthDifference",
      notes,
    ),
    framingLineWindow: optionInRange(
      object.framingLineWindow,
      DEFAULT_CHIASMUS_FRAMING_LINE_WINDOW,
      0,
      8,
      "framingLineWindow",
      notes,
    ),
    excludedFormIds: [],
  };
  for (const id of object.excludedFormIds ?? []) {
    if (getChiasmusForm(id)) {
      if (!options.excludedFormIds.includes(id as ChiasmusFormId)) {
        options.excludedFormIds.push(id as ChiasmusFormId);
      }
    } else {
      notes.push(`Excluded form "${id}" names no catalogued form and is set aside.`);
    }
  }
  const excludedForms = new Set(options.excludedFormIds);

  /* Written lines and clauses. */
  const writtenLines: ChiasmusWrittenLine[] = [];
  const clauses: ChiasmusClause[] = [];
  let wordCount = 0;
  let omittedLineCount = 0;
  let omittedWordCount = 0;
  let stanzaIndex = 0;
  let pendingBreak = false;
  let pendingSection: string | null = null;
  let wordCapReached = false;

  object.lines.forEach((rawLine, sourceLineIndex) => {
    const line: ChiasmusLineInput =
      typeof rawLine === "string" ? { text: rawLine } : rawLine;
    const text = line.text ?? "";
    if (text.trim() === "") {
      pendingBreak = true;
      return;
    }
    if (isHeaderLine(text)) {
      pendingBreak = true;
      const label = headerLabel(text);
      if (label.length > 0) pendingSection = label;
      return;
    }
    if (writtenLines.length >= MAX_CHIASMUS_LINES) {
      omittedLineCount++;
      omittedWordCount += normalizeChiasmusWords(text).length;
      return;
    }
    if (pendingBreak && writtenLines.length > 0) stanzaIndex++;
    pendingBreak = false;
    const lineStanza =
      line.stanzaIndex !== undefined &&
      Number.isInteger(line.stanzaIndex) &&
      line.stanzaIndex >= 0
        ? line.stanzaIndex
        : stanzaIndex;
    stanzaIndex = lineStanza;
    const writtenIndex = writtenLines.length;
    const voice = line.voice?.trim() ? line.voice.trim() : null;
    const section = line.section?.trim() ? line.section.trim() : pendingSection;
    let lineWords = 0;
    let lineClauses = 0;
    const segments = splitLineClauses(text);
    segments.forEach((segment, indexInLine) => {
      const words = normalizeChiasmusWords(segment.text);
      if (wordCapReached) {
        omittedWordCount += words.length;
        return;
      }
      let keptWords = words;
      if (wordCount + words.length > MAX_CHIASMUS_WORDS) {
        const remaining = MAX_CHIASMUS_WORDS - wordCount;
        omittedWordCount += words.length - Math.max(remaining, 0);
        keptWords = words.slice(0, Math.max(remaining, 0));
        wordCapReached = true;
        if (keptWords.length === 0) return;
      }
      wordCount += keptWords.length;
      lineWords += keptWords.length;
      lineClauses++;
      clauses.push({
        index: clauses.length,
        writtenIndex,
        sourceLineIndex,
        indexInLine,
        stanzaIndex: lineStanza,
        text: segment.text,
        words: keptWords,
        skeleton: chiasmusSkeleton(keptWords),
        separatorAfter: segment.separatorAfter,
        voice,
        section,
      });
    });
    writtenLines.push({
      writtenIndex,
      sourceLineIndex,
      text,
      voice,
      section,
      stanzaIndex: lineStanza,
      wordCount: lineWords,
      clauseCount: lineClauses,
    });
  });
  if (omittedLineCount > 0) {
    notes.push(
      `${omittedLineCount} written lines stand past the stated cap of ${MAX_CHIASMUS_LINES} and are counted, not read.`,
    );
  }
  if (omittedWordCount > 0) {
    notes.push(
      `${omittedWordCount} words stand past the stated caps and are counted, not read.`,
    );
  }

  /* Contrast pairs: catalog minus excluded, plus writer-added. */
  const excludedPairIds = new Set<string>();
  for (const id of object.excludedContrastPairIds ?? []) {
    if (getContrastPair(id)) excludedPairIds.add(id);
    else notes.push(`Excluded contrast pair "${id}" names no catalogued pair and is set aside.`);
  }
  const contrastPairs: ContrastPair[] = CONTRAST_PAIRS.filter(
    (pair) => !excludedPairIds.has(pair.id),
  );
  const statedPairs = object.additionalContrastPairs ?? [];
  const omittedPairCount = Math.max(0, statedPairs.length - MAX_ADDITIONAL_CONTRAST_PAIRS);
  let writerAddedPairCount = 0;
  for (const stated of statedPairs.slice(0, MAX_ADDITIONAL_CONTRAST_PAIRS)) {
    const poleAForms = cleanForms(stated.poleAForms, "", notes, "A writer-added contrast pair");
    const poleBForms = cleanForms(stated.poleBForms, "", notes, "A writer-added contrast pair");
    if (poleAForms.length === 0 || poleBForms.length === 0) {
      notes.push("A writer-added contrast pair with an empty pole is set aside.");
      continue;
    }
    const name = stated.name?.trim() || `${poleAForms[0]} / ${poleBForms[0]}`;
    let id = chiasmusIdForName(name) || `writer-pair-${writerAddedPairCount + 1}`;
    if (contrastPairs.some((pair) => pair.id === id)) id = `${id}-writer`;
    contrastPairs.push({
      id,
      name,
      origin: "writer-added",
      domain: stated.domain?.trim() || "writer-added",
      poleAForms,
      poleBForms,
      reading:
        stated.reading?.trim() ||
        "An opposition the writer named, read at the poles as stated.",
      counterReading: PAIR_COUNTER,
      provenance: CHIASMUS_CATALOG_PROVENANCE,
    });
    writerAddedPairCount++;
  }
  if (omittedPairCount > 0) {
    notes.push(
      `${omittedPairCount} writer-added contrast pairs stand past the stated cap and are counted, not read.`,
    );
  }

  /* Framing signals: catalog minus excluded, plus writer-added. */
  const excludedSignalIds = new Set<string>();
  for (const id of object.excludedFramingSignalIds ?? []) {
    if (getChiasmusFramingSignal(id)) excludedSignalIds.add(id);
    else notes.push(`Excluded framing signal "${id}" names no catalogued signal and is set aside.`);
  }
  const framingSignals: ChiasmusFramingSignal[] = CHIASMUS_FRAMING_SIGNALS.filter(
    (signal) => !excludedSignalIds.has(signal.id),
  );
  const statedSignals = object.additionalFramingSignals ?? [];
  const omittedSignalCount = Math.max(
    0,
    statedSignals.length - MAX_ADDITIONAL_CHIASMUS_SIGNALS,
  );
  let writerAddedSignalCount = 0;
  for (const stated of statedSignals.slice(0, MAX_ADDITIONAL_CHIASMUS_SIGNALS)) {
    const forms = cleanForms(stated.forms, stated.name, notes, "A writer-added framing signal");
    if (forms.length === 0) {
      notes.push("A writer-added framing signal with no readable wording is set aside.");
      continue;
    }
    const stance =
      stated.stance && CHIASMUS_FRAMING_STANCES.includes(stated.stance)
        ? stated.stance
        : "contrast-announced";
    let id = chiasmusIdForName(stated.name) || `writer-signal-${writerAddedSignalCount + 1}`;
    if (framingSignals.some((signal) => signal.id === id)) id = `${id}-writer`;
    framingSignals.push({
      id,
      name: stated.name,
      stance,
      origin: "writer-added",
      forms,
      reading:
        stated.reading?.trim() ||
        "Framing wording the writer named, read at the wording as stated.",
      counterReading: STANCE_COUNTER[stance],
      provenance: CHIASMUS_CATALOG_PROVENANCE,
    });
    writerAddedSignalCount++;
  }
  if (omittedSignalCount > 0) {
    notes.push(
      `${omittedSignalCount} writer-added framing signals stand past the stated cap and are counted, not read.`,
    );
  }

  /* Instance construction. */
  const instances: ChiasmusInstance[] = [];
  interface InstanceDraft {
    formId: ChiasmusFormId;
    scope: ChiasmusScope;
    clauses: ChiasmusClause[];
    terms: string[];
    markers: string[];
    reading: string;
    positions?: number[][];
    spanWords?: number | null;
    sharedRoots?: string[];
    contrastPairId?: string | null;
    poleOrder?: ChiasmusPoleOrder | null;
    constructionId?: string | null;
    anchors?: string[];
    varyingWords?: string[];
    memberWordCounts?: number[];
    lengthPattern?: ChiasmusLengthPattern | null;
    skeletons?: string[];
    exactRepeat?: boolean;
    idSuffix?: string;
  }
  const addInstance = (draft: InstanceDraft): ChiasmusInstance | null => {
    if (excludedForms.has(draft.formId)) return null;
    const entry = getChiasmusForm(draft.formId);
    if (!entry) return null;
    const clauseIndexes = draft.clauses.map((clause) => clause.index);
    const instance: ChiasmusInstance = {
      id: `${draft.formId}:${clauseIndexes.join("-")}:${draft.terms.join("+")}${draft.idSuffix ? `:${draft.idSuffix}` : ""}`,
      formId: draft.formId,
      family: entry.family,
      label: entry.name,
      certainty: entry.certainty,
      scope: draft.scope,
      clauseIndexes,
      writtenIndexes: [...new Set(draft.clauses.map((c) => c.writtenIndex))],
      unitTexts: draft.clauses.map((clause) => clause.text),
      terms: draft.terms,
      markers: draft.markers,
      reading: draft.reading,
      counterReading: entry.counterReading,
      voices: uniqueSorted(draft.clauses.map((clause) => clause.voice)),
      sections: uniqueSorted(draft.clauses.map((clause) => clause.section)),
      stanzaIndexes: [...new Set(draft.clauses.map((clause) => clause.stanzaIndex))],
      positions: draft.positions ?? [],
      spanWords: draft.spanWords ?? null,
      sharedRoots: draft.sharedRoots ?? [],
      contrastPairId: draft.contrastPairId ?? null,
      poleOrder: draft.poleOrder ?? null,
      constructionId: draft.constructionId ?? null,
      anchors: draft.anchors ?? [],
      varyingWords: draft.varyingWords ?? [],
      memberWordCounts: draft.memberWordCounts ?? [],
      lengthPattern: draft.lengthPattern ?? null,
      skeletons: draft.skeletons ?? [],
      exactRepeat: draft.exactRepeat ?? false,
    };
    instances.push(instance);
    return instance;
  };

  /* Parallel pairs first: balanced antithesis and series build on them. */
  const parallelByPair = new Map<string, ParallelReading>();
  const parallelPairs: { a: ChiasmusClause; b: ChiasmusClause; reading: ParallelReading }[] = [];
  for (let i = 0; i + 1 < clauses.length; i++) {
    const a = clauses[i];
    const b = clauses[i + 1];
    if (!areSuccessive(a, b)) continue;
    const reading = readParallelPair(a, b, options.maxLengthDifference);
    parallelByPair.set(`${a.index},${b.index}`, reading);
    if (!reading.parallel || !reading.formId) continue;
    parallelPairs.push({ a, b, reading });
    const counts = [a.words.length, b.words.length];
    const pattern = lengthPatternOf(counts);
    const markers: string[] = [];
    if (reading.exactRepeat) markers.push("the clauses repeat in full");
    if (reading.openingWords.length >= 2) {
      markers.push(`shared opening "${reading.openingWords.join(" ")}"`);
    }
    if (reading.anchors.length >= 2) {
      markers.push(
        `same words at the same positions: ${[...new Set(reading.anchors)].join(", ")}`,
      );
    }
    if (reading.skeletonShare === 1) {
      markers.push(`matching skeleton (${a.skeleton})`);
    } else {
      markers.push(
        `skeleton agreement at ${reading.skeletonMatches} of ${Math.max(a.words.length, b.words.length)} positions`,
      );
    }
    addInstance({
      formId: reading.formId,
      scope: "successive-clauses",
      clauses: [a, b],
      terms: [...new Set(reading.anchors)],
      markers,
      reading: reading.exactRepeat
        ? "Two successive clauses repeat in full — the frame held with nothing varying, named as exact repetition rather than variation."
        : reading.formId === "frame-parallelism"
          ? `Two successive clauses share a frame (word counts ${counts.join(", ")}; ${patternPhrase(pattern)}), so the varying words — ${reading.varyingWords.join(", ") || "none"} — line up slot by slot.`
          : `Two successive clauses share a function-word skeleton (word counts ${counts.join(", ")}; ${patternPhrase(pattern)}) with few repeated words — a parallelism candidate, since no part-of-speech parse stands behind the skeleton.`,
      anchors: reading.anchors,
      varyingWords: reading.varyingWords,
      memberWordCounts: counts,
      lengthPattern: pattern,
      skeletons: [a.skeleton, b.skeleton],
      exactRepeat: reading.exactRepeat,
    });
    if (counts[0] === counts[1] && counts[0] >= 3) {
      addInstance({
        formId: "isocolon",
        scope: "successive-clauses",
        clauses: [a, b],
        terms: [...new Set(reading.anchors)],
        markers: [
          `parallel members matched in length at ${counts[0]} words each`,
          ...markers,
        ],
        reading:
          "Parallel members matched in length, so neither side outweighs the other — the equal-members shape classical rhetoric calls isocolon. Word count is the ruler, not breath.",
        anchors: reading.anchors,
        varyingWords: reading.varyingWords,
        memberWordCounts: counts,
        lengthPattern: "even",
        skeletons: [a.skeleton, b.skeleton],
        exactRepeat: reading.exactRepeat,
      });
    }
  }

  /* Parallel series: maximal runs of successive parallel pairs. */
  const seriesRuns: ChiasmusClause[][] = [];
  {
    let current: ChiasmusClause[] = clauses.length > 0 ? [clauses[0]] : [];
    for (let i = 1; i < clauses.length; i++) {
      const prev = clauses[i - 1];
      const clause = clauses[i];
      const reading = parallelByPair.get(`${prev.index},${clause.index}`);
      if (areSuccessive(prev, clause) && reading?.parallel) {
        current.push(clause);
      } else {
        if (current.length >= 3) seriesRuns.push(current);
        current = [clause];
      }
    }
    if (current.length >= 3) seriesRuns.push(current);
  }
  for (const run of seriesRuns) {
    const counts = run.map((clause) => clause.words.length);
    const pattern = lengthPatternOf(counts);
    const sharedAnchors: string[] = [];
    const shortest = Math.min(...counts);
    for (let i = 0; i < shortest; i++) {
      if (run.every((clause) => clause.words[i] === run[0].words[i])) {
        sharedAnchors.push(run[0].words[i]);
      }
    }
    const varying = new Set<string>();
    for (let i = 0; i < Math.max(...counts); i++) {
      const slotWords = run.map((clause) => clause.words[i]).filter(Boolean);
      if (new Set(slotWords).size > 1) slotWords.forEach((w) => varying.add(w));
    }
    const exactRepeat = run.every(
      (clause) => clause.words.join(" ") === run[0].words.join(" "),
    );
    addInstance({
      formId: "parallel-series",
      scope: "series",
      clauses: run,
      terms: [...new Set(sharedAnchors)],
      markers: [
        `${run.length} successive parallel members (word counts ${counts.join(", ")})`,
        ...(sharedAnchors.length > 0
          ? [`anchors every member shares: ${[...new Set(sharedAnchors)].join(", ")}`]
          : ["no anchor every member shares; the skeleton carries the series"]),
        ...(exactRepeat ? ["the members repeat in full"] : []),
      ],
      reading: exactRepeat
        ? `A series of ${run.length} members repeating in full — succession itself is the emphasis, named as exact repetition.`
        : `A series of ${run.length} parallel members; ${patternPhrase(pattern)}. ${run.length === 3 ? "Three members set a pattern and complete it, the triad shape." : "The series runs past three, so it is read as a longer series rather than trimmed to a triad."}`,
      anchors: sharedAnchors,
      varyingWords: [...varying],
      memberWordCounts: counts,
      lengthPattern: pattern,
      skeletons: run.map((clause) => clause.skeleton),
      exactRepeat,
    });
  }

  /* Mirrors. */
  let mirrorPairChecks = 0;
  let mirrorChecksCapped = false;
  const contentPositions = (clause: ChiasmusClause): Map<string, number> => {
    const map = new Map<string, number>();
    clause.words.forEach((word, position) => {
      if (isChiasmusContentWord(word) && !map.has(word)) map.set(word, position);
    });
    return map;
  };

  for (let i = 0; i + 1 < clauses.length; i++) {
    const a = clauses[i];
    const b = clauses[i + 1];
    if (!areSuccessive(a, b)) continue;
    const aContent = contentPositions(a);
    const bContent = contentPositions(b);

    // Exact mirrors: shared content terms in reverse order.
    const shared = [...aContent.keys()]
      .filter((word) => bContent.has(word))
      .sort((x, y) => (aContent.get(x) ?? 0) - (aContent.get(y) ?? 0));
    for (let x = 0; x < shared.length; x++) {
      for (let y = x + 1; y < shared.length; y++) {
        if (mirrorPairChecks >= MAX_CHIASMUS_MIRROR_PAIR_CHECKS) {
          mirrorChecksCapped = true;
          break;
        }
        mirrorPairChecks++;
        const first = shared[x];
        const second = shared[y];
        const aFirst = aContent.get(first) ?? 0;
        const aSecond = aContent.get(second) ?? 0;
        const bFirst = bContent.get(first) ?? 0;
        const bSecond = bContent.get(second) ?? 0;
        if (bSecond >= bFirst) continue;
        const spanA = aSecond - aFirst;
        const spanB = bFirst - bSecond;
        if (spanA > options.maxMirrorSpanWords || spanB > options.maxMirrorSpanWords) {
          continue;
        }
        addInstance({
          formId: "exact-chiasmus",
          scope: "successive-clauses",
          clauses: [a, b],
          terms: [first, second],
          markers: [
            `"${first}" before "${second}", then "${second}" before "${first}"`,
            `term distance ${spanA} words, then ${spanB} words`,
          ],
          reading: `The terms "${first}" and "${second}" trade places across successive clauses — A B, then B A — the mirrored pair classical rhetoric calls chiasmus, in exact words antimetabole.`,
          positions: [
            [aFirst, aSecond],
            [bSecond, bFirst],
          ],
          spanWords: Math.max(spanA, spanB),
        });
      }
    }

    // Root mirrors: term standings reversing, a form changed.
    const aStandings = [...aContent.entries()].sort((p, q) => p[1] - q[1]);
    const bStandings = [...bContent.entries()].sort((p, q) => p[1] - q[1]);
    const seenRootMirrors = new Set<string>();
    for (let x = 0; x < aStandings.length; x++) {
      for (let y = x + 1; y < aStandings.length; y++) {
        const [aFirstWord, aFirstPos] = aStandings[x];
        const [aSecondWord, aSecondPos] = aStandings[y];
        if (aSecondPos - aFirstPos > options.maxMirrorSpanWords) continue;
        for (let p = 0; p < bStandings.length; p++) {
          for (let q = p + 1; q < bStandings.length; q++) {
            if (mirrorPairChecks >= MAX_CHIASMUS_MIRROR_PAIR_CHECKS) {
              mirrorChecksCapped = true;
              break;
            }
            mirrorPairChecks++;
            const [bFirstWord, bFirstPos] = bStandings[p];
            const [bSecondWord, bSecondPos] = bStandings[q];
            if (bSecondPos - bFirstPos > options.maxMirrorSpanWords) continue;
            // A-first term returns as B-second; A-second as B-first.
            const kinFirst =
              aFirstWord === bSecondWord ||
              chiasmusWordsShareRoot(aFirstWord, bSecondWord);
            const kinSecond =
              aSecondWord === bFirstWord ||
              chiasmusWordsShareRoot(aSecondWord, bFirstWord);
            if (!kinFirst || !kinSecond) continue;
            const exactBoth =
              aFirstWord === bSecondWord && aSecondWord === bFirstWord;
            if (exactBoth) continue;
            const rootFirst =
              aFirstWord === bSecondWord
                ? aFirstWord
                : chiasmusSharedRoot(aFirstWord, bSecondWord);
            const rootSecond =
              aSecondWord === bFirstWord
                ? aSecondWord
                : chiasmusSharedRoot(aSecondWord, bFirstWord);
            if (!rootFirst || !rootSecond || rootFirst === rootSecond) continue;
            const key = `${rootFirst}|${rootSecond}|${aFirstWord}|${aSecondWord}|${bFirstWord}|${bSecondWord}`;
            if (seenRootMirrors.has(key)) continue;
            seenRootMirrors.add(key);
            addInstance({
              formId: "root-chiasmus",
              scope: "successive-clauses",
              clauses: [a, b],
              terms: [aFirstWord, aSecondWord, bFirstWord, bSecondWord],
              markers: [
                `"${aFirstWord}" and "${aSecondWord}" return as "${bSecondWord}" and "${bFirstWord}" in reverse order`,
                `shared roots "${rootFirst}" and "${rootSecond}"`,
              ],
              reading: `The terms "${aFirstWord}" and "${aSecondWord}" trade places across successive clauses with a form changed — the mirror carried by root kinship rather than exact spelling.`,
              positions: [
                [aFirstPos, aSecondPos],
                [bFirstPos, bSecondPos],
              ],
              spanWords: Math.max(aSecondPos - aFirstPos, bSecondPos - bFirstPos),
              sharedRoots: [rootFirst, rootSecond],
              idSuffix: `${rootFirst}-${rootSecond}`,
            });
          }
        }
      }
    }

    // Phrase mirrors: two-word phrases trading places.
    const bigramsOf = (clause: ChiasmusClause): Map<string, number> => {
      const map = new Map<string, number>();
      for (let p = 0; p + 1 < clause.words.length; p++) {
        const pair = [clause.words[p], clause.words[p + 1]];
        if (!pair.some(isChiasmusContentWord)) continue;
        const key = pair.join(" ");
        if (!map.has(key)) map.set(key, p);
      }
      return map;
    };
    const aBigrams = bigramsOf(a);
    const bBigrams = bigramsOf(b);
    const sharedBigrams = [...aBigrams.keys()]
      .filter((key) => bBigrams.has(key))
      .sort((p, q) => (aBigrams.get(p) ?? 0) - (aBigrams.get(q) ?? 0));
    for (let x = 0; x < sharedBigrams.length; x++) {
      for (let y = x + 1; y < sharedBigrams.length; y++) {
        if (mirrorPairChecks >= MAX_CHIASMUS_MIRROR_PAIR_CHECKS) {
          mirrorChecksCapped = true;
          break;
        }
        mirrorPairChecks++;
        const firstPhrase = sharedBigrams[x];
        const secondPhrase = sharedBigrams[y];
        const wordsUsed = new Set([...firstPhrase.split(" "), ...secondPhrase.split(" ")]);
        if (wordsUsed.size < 4) continue;
        const aFirst = aBigrams.get(firstPhrase) ?? 0;
        const aSecond = aBigrams.get(secondPhrase) ?? 0;
        const bFirst = bBigrams.get(firstPhrase) ?? 0;
        const bSecond = bBigrams.get(secondPhrase) ?? 0;
        if (bSecond >= bFirst) continue;
        if (
          aSecond - aFirst > options.maxMirrorSpanWords ||
          bFirst - bSecond > options.maxMirrorSpanWords
        ) {
          continue;
        }
        addInstance({
          formId: "phrase-chiasmus",
          scope: "successive-clauses",
          clauses: [a, b],
          terms: [firstPhrase, secondPhrase],
          markers: [
            `phrase "${firstPhrase}" before "${secondPhrase}", then "${secondPhrase}" before "${firstPhrase}"`,
          ],
          reading: `The phrases "${firstPhrase}" and "${secondPhrase}" trade places across successive clauses — whole members crossing over, not single terms.`,
          positions: [
            [aFirst, aSecond],
            [bSecond, bFirst],
          ],
          spanWords: Math.max(aSecond - aFirst, bFirst - bSecond),
        });
      }
    }
  }

  // Within-clause exact mirrors: A B B A in one clause.
  for (const clause of clauses) {
    const seenPairs = new Set<string>();
    const words = clause.words;
    for (let i = 0; i < words.length; i++) {
      if (!isChiasmusContentWord(words[i])) continue;
      for (let j = i + 1; j < words.length; j++) {
        if (!isChiasmusContentWord(words[j]) || words[j] === words[i]) continue;
        const key = `${words[i]}|${words[j]}`;
        if (seenPairs.has(key)) continue;
        let k = -1;
        for (let p = j + 1; p < words.length; p++) {
          if (words[p] === words[j]) {
            k = p;
            break;
          }
        }
        if (k < 0) continue;
        let l = -1;
        for (let p = k + 1; p < words.length; p++) {
          if (words[p] === words[i]) {
            l = p;
            break;
          }
        }
        if (l < 0) continue;
        const span = l - i;
        if (span > options.maxMirrorSpanWords + 4) continue;
        seenPairs.add(key);
        addInstance({
          formId: "exact-chiasmus",
          scope: "within-clause",
          clauses: [clause],
          terms: [words[i], words[j]],
          markers: [
            `"${words[i]} ${words[j]} … ${words[j]} ${words[i]}" inside one clause`,
            `outer span ${span} words`,
          ],
          reading: `The terms "${words[i]}" and "${words[j]}" run A B B A inside one clause — the mirror closed within a single breath.`,
          positions: [[i, j, k, l]],
          spanWords: span,
        });
      }
    }
  }

  // Nested mirrors: four successive clauses opening or landing A B B A.
  const firstContentWord = (clause: ChiasmusClause): string | null =>
    clause.words.find(isChiasmusContentWord) ?? null;
  const lastContentWord = (clause: ChiasmusClause): string | null => {
    for (let p = clause.words.length - 1; p >= 0; p--) {
      if (isChiasmusContentWord(clause.words[p])) return clause.words[p];
    }
    return null;
  };
  for (let i = 0; i + 3 < clauses.length; i++) {
    const window = clauses.slice(i, i + 4);
    if (
      !areSuccessive(window[0], window[1]) ||
      !areSuccessive(window[1], window[2]) ||
      !areSuccessive(window[2], window[3])
    ) {
      continue;
    }
    const readings: { position: "opening" | "landing"; sequence: (string | null)[] }[] = [
      { position: "opening", sequence: window.map(firstContentWord) },
      { position: "landing", sequence: window.map(lastContentWord) },
    ];
    for (const { position, sequence } of readings) {
      const [w0, w1, w2, w3] = sequence;
      if (!w0 || !w1 || w0 === w1 || w2 !== w1 || w3 !== w0) continue;
      addInstance({
        formId: "nested-chiasmus",
        scope: "four-clauses",
        clauses: window,
        terms: [w0, w1],
        markers: [
          `${position} content words run ${w0} ${w1} ${w1} ${w0} across four successive clauses`,
        ],
        reading: `Four successive clauses ${position === "opening" ? "open" : "land"} ${w0}, ${w1}, ${w1}, ${w0} — the outer term framing the inner pair, a ring at clause scale.`,
        idSuffix: position,
      });
    }
  }
  if (mirrorChecksCapped) {
    notes.push(
      `Mirror pair checks reached the stated cap of ${MAX_CHIASMUS_MIRROR_PAIR_CHECKS}; mirrors are read from the pairs checked so far.`,
    );
  }

  /* Antithesis: contrast pairs. */
  const pairLookup = new Map<string, { pair: ContrastPair; side: 0 | 1 }[]>();
  for (const pair of contrastPairs) {
    const sides: [readonly string[], readonly string[]] = [
      pair.poleAForms,
      pair.poleBForms,
    ];
    sides.forEach((forms, side) => {
      for (const formText of forms) {
        const words = normalizeChiasmusWords(formText);
        if (words.length !== 1) continue;
        const entry = { pair, side: side as 0 | 1 };
        const existing = pairLookup.get(words[0]) ?? [];
        if (!existing.some((e) => e.pair.id === pair.id && e.side === side)) {
          existing.push(entry);
        }
        pairLookup.set(words[0], existing);
      }
    });
  }
  interface PoleStanding {
    form: string;
    position: number;
  }
  // Per clause: pairId -> [standingA | null, standingB | null]
  const poleStandings: Map<string, [PoleStanding | null, PoleStanding | null]>[] =
    clauses.map((clause) => {
      const found = new Map<string, [PoleStanding | null, PoleStanding | null]>();
      clause.words.forEach((word, position) => {
        const variants = new Set([word, ...chiasmusWordBases(word)]);
        if (word.endsWith("ness") && word.length > 6) variants.add(word.slice(0, -4));
        for (const variant of variants) {
          for (const entry of pairLookup.get(variant) ?? []) {
            const standings = found.get(entry.pair.id) ?? [null, null];
            if (!standings[entry.side]) {
              standings[entry.side] = { form: word, position };
            }
            found.set(entry.pair.id, standings);
          }
        }
      });
      return found;
    });
  const pairById = new Map(contrastPairs.map((pair) => [pair.id, pair]));

  clauses.forEach((clause, clauseIdx) => {
    for (const [pairId, standings] of poleStandings[clauseIdx]) {
      const [standingA, standingB] = standings;
      if (!standingA || !standingB) continue;
      const pair = pairById.get(pairId);
      if (!pair) continue;
      const poleOrder: ChiasmusPoleOrder =
        standingA.position < standingB.position ? "a-then-b" : "b-then-a";
      addInstance({
        formId: "contrast-pair",
        scope: "within-clause",
        clauses: [clause],
        terms: [standingA.form, standingB.form],
        markers: [
          `contrast pair "${pair.name}" (${pair.domain}) inside one clause`,
          poleOrder === "a-then-b"
            ? `"${standingA.form}" stands before "${standingB.form}"`
            : `"${standingB.form}" stands before "${standingA.form}"`,
        ],
        reading: `The poles "${standingA.form}" and "${standingB.form}" stand inside one clause. Classical rhetoric calls this shape antithesis when the ideas themselves oppose; the pair is observed, the opposition is the writer's reading.`,
        positions: [[standingA.position, standingB.position]],
        contrastPairId: pair.id,
        poleOrder,
      });
    }
  });

  for (let i = 0; i + 1 < clauses.length; i++) {
    const a = clauses[i];
    const b = clauses[i + 1];
    if (!areSuccessive(a, b)) continue;
    const pairIds = new Set([
      ...poleStandings[i].keys(),
      ...poleStandings[i + 1].keys(),
    ]);
    for (const pairId of pairIds) {
      const pair = pairById.get(pairId);
      if (!pair) continue;
      const inA = poleStandings[i].get(pairId) ?? [null, null];
      const inB = poleStandings[i + 1].get(pairId) ?? [null, null];
      // Both poles in either clause already read as within-clause.
      if ((inA[0] && inA[1]) || (inB[0] && inB[1])) continue;
      let standingA: PoleStanding | null = null;
      let standingB: PoleStanding | null = null;
      let poleOrder: ChiasmusPoleOrder | null = null;
      if (inA[0] && inB[1]) {
        standingA = inA[0];
        standingB = inB[1];
        poleOrder = "a-then-b";
      } else if (inA[1] && inB[0]) {
        standingB = inA[1];
        standingA = inB[0];
        poleOrder = "b-then-a";
      }
      if (!standingA || !standingB || !poleOrder) continue;
      const markers = [
        `contrast pair "${pair.name}" (${pair.domain}) across successive clauses`,
        poleOrder === "a-then-b"
          ? `"${standingA.form}" in the first clause, "${standingB.form}" in the second`
          : `"${standingB.form}" in the first clause, "${standingA.form}" in the second`,
      ];
      const reading = `The poles "${standingA.form}" and "${standingB.form}" stand across successive clauses. Classical rhetoric calls this shape antithesis when the ideas themselves oppose; the pair is observed, the opposition is the writer's reading.`;
      addInstance({
        formId: "contrast-pair",
        scope: "successive-clauses",
        clauses: [a, b],
        terms: [standingA.form, standingB.form],
        markers,
        reading,
        positions: [
          [poleOrder === "a-then-b" ? standingA.position : standingB.position],
          [poleOrder === "a-then-b" ? standingB.position : standingA.position],
        ],
        contrastPairId: pair.id,
        poleOrder,
      });
      const parallel = parallelByPair.get(`${a.index},${b.index}`);
      if (parallel?.parallel && parallel.formId) {
        addInstance({
          formId: "balanced-antithesis",
          scope: "successive-clauses",
          clauses: [a, b],
          terms: [standingA.form, standingB.form],
          markers: [
            ...markers,
            `the same clauses read as ${parallel.formId === "frame-parallelism" ? "frame" : "skeleton"} parallelism`,
            ...(parallel.anchors.length > 0
              ? [`frame anchors: ${[...new Set(parallel.anchors)].join(", ")}`]
              : []),
          ],
          reading: `The opposed poles "${standingA.form}" and "${standingB.form}" occupy matching slots in parallel clauses — opposition weighed inside a shared frame, the balanced shape of antithesis.`,
          positions: [
            [poleOrder === "a-then-b" ? standingA.position : standingB.position],
            [poleOrder === "a-then-b" ? standingB.position : standingA.position],
          ],
          contrastPairId: pair.id,
          poleOrder,
          anchors: parallel.anchors,
          varyingWords: parallel.varyingWords,
          memberWordCounts: [a.words.length, b.words.length],
          lengthPattern: lengthPatternOf([a.words.length, b.words.length]),
          skeletons: [a.skeleton, b.skeleton],
        });
      }
    }
  }

  /* Antithesis: constructions over each line's word stream. */
  const clausesByLine = new Map<number, ChiasmusClause[]>();
  for (const clause of clauses) {
    const group = clausesByLine.get(clause.writtenIndex) ?? [];
    group.push(clause);
    clausesByLine.set(clause.writtenIndex, group);
  }
  const notButLines = new Set<number>();
  for (const [writtenIndex, lineClauses] of clausesByLine) {
    const stream: { word: string; clause: ChiasmusClause }[] = [];
    for (const clause of lineClauses) {
      for (const word of clause.words) stream.push({ word, clause });
    }
    for (const entry of CONTRAST_CONSTRUCTIONS) {
      if (entry.id === "versus") {
        const at = stream.findIndex(
          (item) => item.word === "versus" || item.word === "vs",
        );
        if (at <= 0 || at >= stream.length - 1) continue;
        addInstance({
          formId: "contrast-construction",
          scope: "within-line",
          clauses: [stream[at].clause],
          terms: [stream[at - 1].word, stream[at + 1].word],
          markers: [
            `"${stream[at - 1].word} versus ${stream[at + 1].word}" setting two terms against each other`,
          ],
          reading: `The construction "versus" sets "${stream[at - 1].word}" against "${stream[at + 1].word}" by name. Whether the terms truly oppose is the writer's reading.`,
          constructionId: entry.id,
        });
        continue;
      }
      const firstAt = stream.findIndex((item) => item.word === entry.first);
      if (firstAt < 0 || !entry.second) continue;
      const secondAt = stream.findIndex(
        (item, idx) =>
          idx > firstAt &&
          idx - firstAt <= entry.maxGapWords &&
          item.word === entry.second,
      );
      if (secondAt < 0) continue;
      if (entry.id === "not-but") notButLines.add(writtenIndex);
      const involved = [
        ...new Set(stream.slice(firstAt, secondAt + 1).map((item) => item.clause)),
      ];
      const between = stream
        .slice(firstAt + 1, secondAt)
        .map((item) => item.word)
        .filter(isChiasmusContentWord);
      const after = stream
        .slice(secondAt + 1, secondAt + 4)
        .map((item) => item.word)
        .filter(isChiasmusContentWord);
      addInstance({
        formId: "contrast-construction",
        scope: "within-line",
        clauses: involved,
        terms: [...between.slice(0, 2), ...after.slice(0, 2)],
        markers: [
          `"${entry.name}" construction across ${secondAt - firstAt} words`,
          ...(between.length > 0 ? [`refused or offered side: ${between.join(" ")}`] : []),
          ...(after.length > 0 ? [`taken side begins: ${after.join(" ")}`] : []),
        ],
        reading: `The construction "${entry.name}" weighs one side against another in the open. The construction is observed; whether the terms it joins truly oppose is the writer's reading.`,
        constructionId: entry.id,
      });
    }
  }

  /* Antithesis: negation turns across a shared frame. */
  for (let i = 0; i + 1 < clauses.length; i++) {
    const a = clauses[i];
    const b = clauses[i + 1];
    if (!areSuccessive(a, b)) continue;
    if (a.writtenIndex === b.writtenIndex && notButLines.has(a.writtenIndex)) continue;
    const aNegations = a.words.filter(isChiasmusNegation);
    const bNegations = b.words.filter(isChiasmusNegation);
    if ((aNegations.length > 0) === (bNegations.length > 0)) continue;
    const opening = sharedOpeningWords(a, b);
    if (opening.length === 0) continue;
    const aContent = new Set(a.words.filter(isChiasmusContentWord));
    const sharedContent = b.words.filter(
      (word) => isChiasmusContentWord(word) && aContent.has(word),
    );
    const rootShared = b.words.filter(
      (word) =>
        isChiasmusContentWord(word) &&
        [...aContent].some((other) => chiasmusWordsShareRoot(word, other)),
    );
    const parallel = parallelByPair.get(`${a.index},${b.index}`);
    const anchors = parallel?.anchors ?? [];
    const aWords = new Set(a.words);
    const sharedWords = [...new Set(b.words.filter((word) => aWords.has(word)))];
    if (
      sharedContent.length === 0 &&
      rootShared.length === 0 &&
      !parallel?.parallel &&
      anchors.length < 2 &&
      sharedWords.length < 2
    ) {
      continue;
    }
    const negatedClause = aNegations.length > 0 ? a : b;
    const negationWord = (aNegations.length > 0 ? aNegations : bNegations)[0];
    addInstance({
      formId: "negation-contrast",
      scope: "successive-clauses",
      clauses: [a, b],
      terms: [...new Set([negationWord, ...sharedContent, ...rootShared])],
      markers: [
        `shared opening "${opening.join(" ")}"`,
        `"${negationWord}" negates the ${negatedClause === a ? "first" : "second"} clause only`,
        ...(sharedContent.length > 0
          ? [`shared term: ${[...new Set(sharedContent)].join(", ")}`]
          : []),
        ...(rootShared.length > 0 && sharedContent.length === 0
          ? [`root-kin term returns: ${[...new Set(rootShared)].join(", ")}`]
          : []),
      ],
      reading:
        "Successive clauses share an opening and a frame, and one is negated — the second clause turns the first by refusal. Negation scope is not parsed; whether the turn weighs opposed ideas is the writer's reading.",
      anchors,
      skeletons: [a.skeleton, b.skeleton],
      memberWordCounts: [a.words.length, b.words.length],
      lengthPattern: lengthPatternOf([a.words.length, b.words.length]),
    });
  }

  /* Sort instances: first clause, then catalog order, then terms. */
  const formOrder = new Map(CHIASMUS_FORM_IDS.map((id, idx) => [id, idx]));
  instances.sort((x, y) => {
    const byClause = (x.clauseIndexes[0] ?? 0) - (y.clauseIndexes[0] ?? 0);
    if (byClause !== 0) return byClause;
    const byForm = (formOrder.get(x.formId) ?? 0) - (formOrder.get(y.formId) ?? 0);
    if (byForm !== 0) return byForm;
    return x.id < y.id ? -1 : x.id > y.id ? 1 : 0;
  });

  /* Framing occurrences: longest wording standing over shorter. */
  const framingOccurrences = readFramingOccurrences(
    writtenLines,
    clauses,
    framingSignals,
    instances,
    options.framingLineWindow,
  );

  /* Declared figures. */
  const statedDeclared = object.declaredFigures ?? [];
  const omittedDeclaredCount = Math.max(
    0,
    statedDeclared.length - MAX_DECLARED_CHIASMUS_FIGURES,
  );
  if (omittedDeclaredCount > 0) {
    notes.push(
      `${omittedDeclaredCount} declared figures stand past the stated cap and are counted, not read.`,
    );
  }
  const declaredReadings: DeclaredChiasmusReading[] = [];
  const declaredMatchers: {
    forms: string[];
    formId: ChiasmusFormId | null;
    family: ChiasmusFamilyId | null;
  }[] = [];
  for (const stated of statedDeclared.slice(0, MAX_DECLARED_CHIASMUS_FIGURES)) {
    const forms = cleanForms(stated.forms, stated.name, notes, "A declared figure");
    const formId =
      stated.formId && getChiasmusForm(stated.formId) ? stated.formId : null;
    if (stated.formId && !formId) {
      notes.push(
        `Declared figure "${stated.name}" states form "${stated.formId}", which names no catalogued form; the wording alone is read.`,
      );
    }
    const family =
      stated.family && CHIASMUS_FAMILY_IDS.includes(stated.family)
        ? stated.family
        : formId
          ? chiasmusFamilyOfForm(formId)
          : null;
    declaredMatchers.push({ forms, formId, family });
    declaredReadings.push(
      readDeclaredFigure(stated, forms, formId, family, clauses, instances),
    );
  }
  const undeclaredInstances = instances.filter(
    (instance) =>
      !declaredMatchers.some((matcher) => instanceMatchesDeclared(instance, matcher)),
  );

  return {
    writtenLines,
    clauses,
    instances,
    framingOccurrences,
    declaredReadings,
    undeclaredInstances,
    options,
    notes,
    wordCount,
    omittedLineCount,
    omittedWordCount,
    mirrorPairChecks,
    mirrorChecksCapped,
    writerAddedPairCount,
    omittedPairCount,
    writerAddedSignalCount,
    omittedSignalCount,
    declaredCount: declaredReadings.length,
    omittedDeclaredCount,
    contrastPairs,
    framingSignals,
  };
}

/* ------------------------------------------------------------------ */
/* Framing occurrences                                                 */
/* ------------------------------------------------------------------ */

export interface ChiasmusFramingOccurrence {
  signalId: string;
  name: string;
  stance: ChiasmusFramingStance;
  origin: "catalog" | "writer-added";
  /** The wording as matched, normalized. */
  form: string;
  writtenIndex: number;
  clauseIndexes: number[];
  /** Word position in the written line where the wording starts. */
  wordPosition: number;
  negated: boolean;
  quoted: boolean;
  emphasised: boolean;
  /** An instance stands within the stated line window. */
  nearInstance: boolean;
  /** Form ids of instances standing near, catalog order. */
  nearFormIds: ChiasmusFormId[];
  reading: string;
  counterReading: string;
  voice: string | null;
  section: string | null;
}

function readFramingOccurrences(
  writtenLines: ChiasmusWrittenLine[],
  clauses: ChiasmusClause[],
  signals: ChiasmusFramingSignal[],
  instances: ChiasmusInstance[],
  lineWindow: number,
): ChiasmusFramingOccurrence[] {
  interface CandidateForm {
    signal: ChiasmusFramingSignal;
    form: string;
    words: string[];
  }
  const candidateForms: CandidateForm[] = [];
  for (const signal of signals) {
    for (const formText of signal.forms) {
      const words = normalizeChiasmusWords(formText);
      if (words.length > 0) {
        candidateForms.push({ signal, form: words.join(" "), words });
      }
    }
  }
  candidateForms.sort(
    (x, y) => y.words.length - x.words.length || (x.form < y.form ? -1 : 1),
  );

  const clausesByLine = new Map<number, ChiasmusClause[]>();
  for (const clause of clauses) {
    const group = clausesByLine.get(clause.writtenIndex) ?? [];
    group.push(clause);
    clausesByLine.set(clause.writtenIndex, group);
  }

  const occurrences: ChiasmusFramingOccurrence[] = [];
  for (const line of writtenLines) {
    const lineClauses = clausesByLine.get(line.writtenIndex) ?? [];
    const stream: { word: string; clauseIndex: number }[] = [];
    for (const clause of lineClauses) {
      for (const word of clause.words) {
        stream.push({ word, clauseIndex: clause.index });
      }
    }
    const claimed = new Array<boolean>(stream.length).fill(false);
    const lineOccurrences: ChiasmusFramingOccurrence[] = [];
    for (const candidate of candidateForms) {
      const width = candidate.words.length;
      for (let start = 0; start + width <= stream.length; start++) {
        let matches = true;
        for (let offset = 0; offset < width; offset++) {
          if (claimed[start + offset] || stream[start + offset].word !== candidate.words[offset]) {
            matches = false;
            break;
          }
        }
        if (!matches) continue;
        for (let offset = 0; offset < width; offset++) claimed[start + offset] = true;
        const before = stream
          .slice(Math.max(0, start - 3), start)
          .map((item) => item.word);
        const near = instances.filter((instance) =>
          instance.writtenIndexes.some(
            (writtenIndex) => Math.abs(writtenIndex - line.writtenIndex) <= lineWindow,
          ),
        );
        const formOrder = new Map(CHIASMUS_FORM_IDS.map((id, idx) => [id, idx]));
        const nearFormIds = [...new Set(near.map((instance) => instance.formId))].sort(
          (x, y) => (formOrder.get(x) ?? 0) - (formOrder.get(y) ?? 0),
        );
        lineOccurrences.push({
          signalId: candidate.signal.id,
          name: candidate.signal.name,
          stance: candidate.signal.stance,
          origin: candidate.signal.origin,
          form: candidate.form,
          writtenIndex: line.writtenIndex,
          clauseIndexes: [
            ...new Set(
              stream.slice(start, start + width).map((item) => item.clauseIndex),
            ),
          ],
          wordPosition: start,
          negated: before.some(isChiasmusNegation),
          quoted: /["“”]/.test(line.text),
          emphasised:
            line.text.includes("!") ||
            candidate.words.some((word) =>
              new RegExp(`\\b${word.toUpperCase()}\\b`).test(line.text),
            ),
          nearInstance: near.length > 0,
          nearFormIds,
          reading: candidate.signal.reading,
          counterReading: candidate.signal.counterReading,
          voice: line.voice,
          section: line.section,
        });
      }
    }
    lineOccurrences.sort((x, y) => x.wordPosition - y.wordPosition);
    occurrences.push(...lineOccurrences);
  }
  return occurrences;
}

/* ------------------------------------------------------------------ */
/* Declared figures                                                    */
/* ------------------------------------------------------------------ */

export type DeclaredChiasmusStatus = "present" | "absent" | "not-stated";

export interface DeclaredChiasmusReading {
  name: string;
  forms: string[];
  formId: ChiasmusFormId | null;
  family: ChiasmusFamilyId | null;
  /** The declared wording standing in the piece. */
  status: "present" | "absent";
  /** The stated form or family standing at the wording. */
  figureStatus: DeclaredChiasmusStatus;
  /** Clauses carrying a declared form. */
  clauseIndexes: number[];
  writtenIndexes: number[];
  occurrenceCount: number;
  matchingInstanceCount: number;
  matchingInstanceIds: string[];
  expectedInstanceCount: number | null;
  reachesStatedCount: boolean | null;
  reading: string;
}

function formStandsInWords(form: string, words: readonly string[]): boolean {
  const formWords = form.split(" ");
  if (formWords.length === 0 || formWords.length > words.length) return false;
  for (let start = 0; start + formWords.length <= words.length; start++) {
    if (formWords.every((word, offset) => words[start + offset] === word)) {
      return true;
    }
  }
  return false;
}

function instanceMatchesDeclared(
  instance: ChiasmusInstance,
  matcher: {
    forms: string[];
    formId: ChiasmusFormId | null;
    family: ChiasmusFamilyId | null;
  },
): boolean {
  if (matcher.formId && instance.formId !== matcher.formId) return false;
  if (!matcher.formId && matcher.family && instance.family !== matcher.family) {
    return false;
  }
  return matcher.forms.some(
    (formText) =>
      instance.terms.some(
        (term) =>
          term === formText ||
          formStandsInWords(formText, term.split(" ")) ||
          formStandsInWords(term, formText.split(" ")),
      ) ||
      instance.unitTexts.some((text) =>
        formStandsInWords(formText, normalizeChiasmusWords(text)),
      ),
  );
}

function readDeclaredFigure(
  stated: DeclaredChiasmusFigure,
  forms: string[],
  formId: ChiasmusFormId | null,
  family: ChiasmusFamilyId | null,
  clauses: ChiasmusClause[],
  instances: ChiasmusInstance[],
): DeclaredChiasmusReading {
  const carrying = clauses.filter((clause) =>
    forms.some((formText) => formStandsInWords(formText, clause.words)),
  );
  const occurrenceCount = clauses.reduce((sum, clause) => {
    let count = sum;
    for (const formText of forms) {
      const formWords = formText.split(" ");
      for (let start = 0; start + formWords.length <= clause.words.length; start++) {
        if (formWords.every((word, offset) => clause.words[start + offset] === word)) {
          count++;
        }
      }
    }
    return count;
  }, 0);
  const matching = instances.filter((instance) =>
    instanceMatchesDeclared(instance, { forms, formId, family }),
  );
  const status = carrying.length > 0 ? "present" : "absent";
  const figureStatus: DeclaredChiasmusStatus =
    !formId && !family ? "not-stated" : matching.length > 0 ? "present" : "absent";
  const expected =
    stated.expectedInstanceCount !== undefined &&
    Number.isInteger(stated.expectedInstanceCount) &&
    stated.expectedInstanceCount >= 0
      ? stated.expectedInstanceCount
      : null;
  return {
    name: stated.name,
    forms,
    formId,
    family,
    status,
    figureStatus,
    clauseIndexes: carrying.map((clause) => clause.index),
    writtenIndexes: [...new Set(carrying.map((clause) => clause.writtenIndex))],
    occurrenceCount,
    matchingInstanceCount: matching.length,
    matchingInstanceIds: matching
      .slice(0, MAX_CHIASMUS_INSTANCES_LISTED)
      .map((instance) => instance.id),
    expectedInstanceCount: expected,
    reachesStatedCount: expected === null ? null : matching.length >= expected,
    reading:
      status === "absent"
        ? `The declared wording ${forms.map((f) => `"${f}"`).join(", ")} does not stand in the piece as stated; a figure carried in other words reads as absent here, and that absence describes the wording, not the intention.`
        : figureStatus === "absent"
          ? `The declared wording stands, but no instance of the stated ${formId ?? family} stands at it; the words are present and the stated arrangement is not read at them.`
          : figureStatus === "present"
            ? `The declared wording stands and ${matching.length} matching instance${matching.length === 1 ? "" : "s"} of the stated ${formId ?? family} stand at it.`
            : `The declared wording stands in ${carrying.length} clause${carrying.length === 1 ? "" : "s"}; no form or family was stated to read against it.`,
  };
}

/* ------------------------------------------------------------------ */
/* Shared result helpers                                               */
/* ------------------------------------------------------------------ */

export interface ChiasmusFormCount {
  formId: ChiasmusFormId;
  family: ChiasmusFamilyId;
  count: number;
}

export interface ChiasmusFamilyCount {
  family: ChiasmusFamilyId;
  count: number;
}

function formCounts(instances: ChiasmusInstance[]): ChiasmusFormCount[] {
  return CHIASMUS_FORMS.map((entry) => ({
    formId: entry.id,
    family: entry.family,
    count: instances.filter((instance) => instance.formId === entry.id).length,
  })).filter((row) => row.count > 0);
}

function familyCounts(instances: ChiasmusInstance[]): ChiasmusFamilyCount[] {
  return CHIASMUS_FAMILY_IDS.map((family) => ({
    family,
    count: instances.filter((instance) => instance.family === family).length,
  })).filter((row) => row.count > 0);
}

function listedInstances(instances: ChiasmusInstance[]): {
  instances: ChiasmusInstance[];
  instanceCount: number;
  omittedInstanceCount: number;
} {
  return {
    instances: instances.slice(0, MAX_CHIASMUS_INSTANCES_LISTED),
    instanceCount: instances.length,
    omittedInstanceCount: Math.max(0, instances.length - MAX_CHIASMUS_INSTANCES_LISTED),
  };
}

function stanzaCountOf(context: Context): number {
  return new Set(context.writtenLines.map((line) => line.stanzaIndex)).size;
}

/* ------------------------------------------------------------------ */
/* Inventory                                                           */
/* ------------------------------------------------------------------ */

export interface ChiasmusInventoryResult {
  writtenLineCount: number;
  clauseCount: number;
  stanzaCount: number;
  wordCount: number;
  omittedLineCount: number;
  omittedWordCount: number;
  maxMirrorSpanWords: number;
  maxLengthDifference: number;
  excludedFormIds: ChiasmusFormId[];
  instances: ChiasmusInstance[];
  instanceCount: number;
  omittedInstanceCount: number;
  formCounts: ChiasmusFormCount[];
  familyCounts: ChiasmusFamilyCount[];
  presentFormIds: ChiasmusFormId[];
  absentFormIds: ChiasmusFormId[];
  presentFamilies: ChiasmusFamilyId[];
  exactRepeatInstanceCount: number;
  mirrorPairChecks: number;
  mirrorChecksCapped: boolean;
  notes: string[];
}

function buildInventory(context: Context): ChiasmusInventoryResult {
  const presentFormIds = CHIASMUS_FORM_IDS.filter((id) =>
    context.instances.some((instance) => instance.formId === id),
  );
  return {
    writtenLineCount: context.writtenLines.length,
    clauseCount: context.clauses.length,
    stanzaCount: stanzaCountOf(context),
    wordCount: context.wordCount,
    omittedLineCount: context.omittedLineCount,
    omittedWordCount: context.omittedWordCount,
    maxMirrorSpanWords: context.options.maxMirrorSpanWords,
    maxLengthDifference: context.options.maxLengthDifference,
    excludedFormIds: context.options.excludedFormIds,
    ...listedInstances(context.instances),
    formCounts: formCounts(context.instances),
    familyCounts: familyCounts(context.instances),
    presentFormIds,
    absentFormIds: CHIASMUS_FORM_IDS.filter((id) => !presentFormIds.includes(id)),
    presentFamilies: CHIASMUS_FAMILY_IDS.filter((family) =>
      context.instances.some((instance) => instance.family === family),
    ),
    exactRepeatInstanceCount: context.instances.filter(
      (instance) => instance.exactRepeat,
    ).length,
    mirrorPairChecks: context.mirrorPairChecks,
    mirrorChecksCapped: context.mirrorChecksCapped,
    notes: context.notes,
  };
}

export function analyzeChiasmusInventory(
  input: ChiasmusDepthInput,
): ChiasmusInventoryResult {
  return buildInventory(prepare(input));
}

/* ------------------------------------------------------------------ */
/* Mirrors                                                             */
/* ------------------------------------------------------------------ */

export interface ChiasmusMirrorsResult {
  instances: ChiasmusInstance[];
  instanceCount: number;
  omittedInstanceCount: number;
  exactCount: number;
  rootCount: number;
  phraseCount: number;
  nestedCount: number;
  withinClauseCount: number;
  successiveCount: number;
  /** Distinct mirrored term pairs, as "first + second", first appearance. */
  termPairs: string[];
  returningTermPairs: { pair: string; instanceCount: number }[];
  widestSpanWords: number | null;
  narrowestSpanWords: number | null;
  mirrorPairChecks: number;
  mirrorChecksCapped: boolean;
  notes: string[];
}

function buildMirrors(context: Context): ChiasmusMirrorsResult {
  const mirrors = context.instances.filter(
    (instance) => instance.family === "chiasmus",
  );
  const pairCounts = new Map<string, number>();
  for (const instance of mirrors) {
    const pair = instance.terms.slice(0, 2).join(" + ");
    pairCounts.set(pair, (pairCounts.get(pair) ?? 0) + 1);
  }
  const spans = mirrors
    .map((instance) => instance.spanWords)
    .filter((span): span is number => span !== null);
  return {
    ...listedInstances(mirrors),
    exactCount: mirrors.filter((i) => i.formId === "exact-chiasmus").length,
    rootCount: mirrors.filter((i) => i.formId === "root-chiasmus").length,
    phraseCount: mirrors.filter((i) => i.formId === "phrase-chiasmus").length,
    nestedCount: mirrors.filter((i) => i.formId === "nested-chiasmus").length,
    withinClauseCount: mirrors.filter((i) => i.scope === "within-clause").length,
    successiveCount: mirrors.filter((i) => i.scope === "successive-clauses").length,
    termPairs: [...pairCounts.keys()],
    returningTermPairs: [...pairCounts.entries()]
      .filter(([, count]) => count >= 2)
      .map(([pair, instanceCount]) => ({ pair, instanceCount })),
    widestSpanWords: spans.length > 0 ? Math.max(...spans) : null,
    narrowestSpanWords: spans.length > 0 ? Math.min(...spans) : null,
    mirrorPairChecks: context.mirrorPairChecks,
    mirrorChecksCapped: context.mirrorChecksCapped,
    notes: context.notes,
  };
}

export function analyzeChiasmusMirrors(
  input: ChiasmusDepthInput,
): ChiasmusMirrorsResult {
  return buildMirrors(prepare(input));
}

/* ------------------------------------------------------------------ */
/* Contrasts                                                           */
/* ------------------------------------------------------------------ */

export interface ContrastPairSummary {
  pairId: string;
  name: string;
  domain: string;
  origin: "catalog" | "writer-added";
  instanceCount: number;
  withinClauseCount: number;
  successiveCount: number;
  balancedCount: number;
  aThenBCount: number;
  bThenACount: number;
}

export interface ChiasmusContrastsResult {
  instances: ChiasmusInstance[];
  instanceCount: number;
  omittedInstanceCount: number;
  contrastPairCount: number;
  constructionCount: number;
  negationCount: number;
  balancedCount: number;
  pairSummaries: ContrastPairSummary[];
  /** Catalog and writer-added pairs read, after exclusions. */
  pairsReadCount: number;
  writerAddedPairCount: number;
  omittedPairCount: number;
  constructionIdsPresent: string[];
  domainsPresent: string[];
  notes: string[];
}

function buildContrasts(context: Context): ChiasmusContrastsResult {
  const contrasts = context.instances.filter(
    (instance) => instance.family === "antithesis",
  );
  const summaries = new Map<string, ContrastPairSummary>();
  for (const instance of contrasts) {
    if (!instance.contrastPairId) continue;
    const pair = context.contrastPairs.find(
      (entry) => entry.id === instance.contrastPairId,
    );
    if (!pair) continue;
    const summary = summaries.get(pair.id) ?? {
      pairId: pair.id,
      name: pair.name,
      domain: pair.domain,
      origin: pair.origin,
      instanceCount: 0,
      withinClauseCount: 0,
      successiveCount: 0,
      balancedCount: 0,
      aThenBCount: 0,
      bThenACount: 0,
    };
    summary.instanceCount++;
    if (instance.scope === "within-clause") summary.withinClauseCount++;
    if (instance.scope === "successive-clauses") summary.successiveCount++;
    if (instance.formId === "balanced-antithesis") summary.balancedCount++;
    if (instance.poleOrder === "a-then-b") summary.aThenBCount++;
    if (instance.poleOrder === "b-then-a") summary.bThenACount++;
    summaries.set(pair.id, summary);
  }
  return {
    ...listedInstances(contrasts),
    contrastPairCount: contrasts.filter((i) => i.formId === "contrast-pair").length,
    constructionCount: contrasts.filter(
      (i) => i.formId === "contrast-construction",
    ).length,
    negationCount: contrasts.filter((i) => i.formId === "negation-contrast").length,
    balancedCount: contrasts.filter((i) => i.formId === "balanced-antithesis").length,
    pairSummaries: [...summaries.values()],
    pairsReadCount: context.contrastPairs.length,
    writerAddedPairCount: context.writerAddedPairCount,
    omittedPairCount: context.omittedPairCount,
    constructionIdsPresent: [
      ...new Set(
        contrasts
          .map((instance) => instance.constructionId)
          .filter((id): id is string => id !== null),
      ),
    ],
    domainsPresent: [...new Set([...summaries.values()].map((s) => s.domain))],
    notes: context.notes,
  };
}

export function analyzeChiasmusContrasts(
  input: ChiasmusDepthInput,
): ChiasmusContrastsResult {
  return buildContrasts(prepare(input));
}

/* ------------------------------------------------------------------ */
/* Frames                                                              */
/* ------------------------------------------------------------------ */

export interface ChiasmusFramesResult {
  instances: ChiasmusInstance[];
  instanceCount: number;
  omittedInstanceCount: number;
  framePairCount: number;
  skeletonPairCount: number;
  isocolonCount: number;
  seriesCount: number;
  longestSeriesMembers: number;
  triadCount: number;
  lengthPatternCounts: { pattern: ChiasmusLengthPattern; count: number }[];
  /** Anchor words by standing count, then first appearance. */
  anchorWords: { word: string; instanceCount: number }[];
  exactRepeatCount: number;
  notes: string[];
}

function buildFrames(context: Context): ChiasmusFramesResult {
  const frames = context.instances.filter(
    (instance) => instance.family === "parallelism",
  );
  const series = frames.filter((instance) => instance.formId === "parallel-series");
  const patterns: ChiasmusLengthPattern[] = [
    "even",
    "ascending",
    "descending",
    "mixed",
  ];
  const anchorCounts = new Map<string, number>();
  for (const instance of frames) {
    for (const word of new Set(instance.anchors)) {
      anchorCounts.set(word, (anchorCounts.get(word) ?? 0) + 1);
    }
  }
  return {
    ...listedInstances(frames),
    framePairCount: frames.filter((i) => i.formId === "frame-parallelism").length,
    skeletonPairCount: frames.filter((i) => i.formId === "skeleton-parallelism")
      .length,
    isocolonCount: frames.filter((i) => i.formId === "isocolon").length,
    seriesCount: series.length,
    longestSeriesMembers:
      series.length > 0
        ? Math.max(...series.map((instance) => instance.memberWordCounts.length))
        : 0,
    triadCount: series.filter(
      (instance) => instance.memberWordCounts.length === 3,
    ).length,
    lengthPatternCounts: patterns
      .map((pattern) => ({
        pattern,
        count: frames.filter((instance) => instance.lengthPattern === pattern).length,
      }))
      .filter((row) => row.count > 0),
    anchorWords: [...anchorCounts.entries()]
      .map(([word, instanceCount]) => ({ word, instanceCount }))
      .sort((x, y) => y.instanceCount - x.instanceCount),
    exactRepeatCount: frames.filter((instance) => instance.exactRepeat).length,
    notes: context.notes,
  };
}

export function analyzeChiasmusFrames(
  input: ChiasmusDepthInput,
): ChiasmusFramesResult {
  return buildFrames(prepare(input));
}

/* ------------------------------------------------------------------ */
/* Framing and voice                                                   */
/* ------------------------------------------------------------------ */

export interface ChiasmusLabelProfile {
  label: string;
  writtenLineCount: number;
  instanceCount: number;
  familyCounts: ChiasmusFamilyCount[];
  formCounts: ChiasmusFormCount[];
  framingCount: number;
}

export interface ChiasmusFramingResult {
  occurrences: ChiasmusFramingOccurrence[];
  occurrenceCount: number;
  omittedOccurrenceCount: number;
  contrastAnnouncedCount: number;
  reversalAnnouncedCount: number;
  balanceAnnouncedCount: number;
  choiceFramingCount: number;
  refusalOfBalanceCount: number;
  namedFormCount: number;
  nearInstanceCount: number;
  negatedCount: number;
  quotedCount: number;
  emphasisedCount: number;
  writerAddedSignalCount: number;
  omittedSignalCount: number;
  framingLineWindow: number;
  voices: ChiasmusLabelProfile[];
  sections: ChiasmusLabelProfile[];
  unlabelledVoiceLineCount: number;
  unlabelledSectionLineCount: number;
  notes: string[];
}

function labelProfiles(
  context: Context,
  pick: (line: ChiasmusWrittenLine) => string | null,
  pickInstance: (instance: ChiasmusInstance) => string[],
  pickOccurrence: (occurrence: ChiasmusFramingOccurrence) => string | null,
): ChiasmusLabelProfile[] {
  const labels: string[] = [];
  for (const line of context.writtenLines) {
    const label = pick(line);
    if (label && !labels.includes(label)) labels.push(label);
  }
  return labels.slice(0, MAX_CHIASMUS_GROUPS_LISTED).map((label) => {
    const instances = context.instances.filter((instance) =>
      pickInstance(instance).includes(label),
    );
    return {
      label,
      writtenLineCount: context.writtenLines.filter((line) => pick(line) === label)
        .length,
      instanceCount: instances.length,
      familyCounts: familyCounts(instances),
      formCounts: formCounts(instances),
      framingCount: context.framingOccurrences.filter(
        (occurrence) => pickOccurrence(occurrence) === label,
      ).length,
    };
  });
}

function buildFraming(context: Context): ChiasmusFramingResult {
  const occurrences = context.framingOccurrences;
  const byStance = (stance: ChiasmusFramingStance): number =>
    occurrences.filter((occurrence) => occurrence.stance === stance).length;
  return {
    occurrences: occurrences.slice(0, MAX_CHIASMUS_FRAMING_LISTED),
    occurrenceCount: occurrences.length,
    omittedOccurrenceCount: Math.max(
      0,
      occurrences.length - MAX_CHIASMUS_FRAMING_LISTED,
    ),
    contrastAnnouncedCount: byStance("contrast-announced"),
    reversalAnnouncedCount: byStance("reversal-announced"),
    balanceAnnouncedCount: byStance("balance-announced"),
    choiceFramingCount: byStance("choice-framing"),
    refusalOfBalanceCount: byStance("refusal-of-balance"),
    namedFormCount: byStance("named-form"),
    nearInstanceCount: occurrences.filter((o) => o.nearInstance).length,
    negatedCount: occurrences.filter((o) => o.negated).length,
    quotedCount: occurrences.filter((o) => o.quoted).length,
    emphasisedCount: occurrences.filter((o) => o.emphasised).length,
    writerAddedSignalCount: context.writerAddedSignalCount,
    omittedSignalCount: context.omittedSignalCount,
    framingLineWindow: context.options.framingLineWindow,
    voices: labelProfiles(
      context,
      (line) => line.voice,
      (instance) => instance.voices,
      (occurrence) => occurrence.voice,
    ),
    sections: labelProfiles(
      context,
      (line) => line.section,
      (instance) => instance.sections,
      (occurrence) => occurrence.section,
    ),
    unlabelledVoiceLineCount: context.writtenLines.filter(
      (line) => line.voice === null,
    ).length,
    unlabelledSectionLineCount: context.writtenLines.filter(
      (line) => line.section === null,
    ).length,
    notes: context.notes,
  };
}

export function analyzeChiasmusFraming(
  input: ChiasmusDepthInput,
): ChiasmusFramingResult {
  return buildFraming(prepare(input));
}

/* ------------------------------------------------------------------ */
/* Declared figures result                                             */
/* ------------------------------------------------------------------ */

export interface DeclaredChiasmusResult {
  readings: DeclaredChiasmusReading[];
  declaredCount: number;
  omittedDeclaredCount: number;
  presentCount: number;
  absentCount: number;
  figureAbsentCount: number;
  undeclaredInstances: ChiasmusInstance[];
  undeclaredInstanceCount: number;
  omittedUndeclaredCount: number;
  notes: string[];
}

function buildDeclared(context: Context): DeclaredChiasmusResult {
  const listed = listedInstances(context.undeclaredInstances);
  return {
    readings: context.declaredReadings,
    declaredCount: context.declaredCount,
    omittedDeclaredCount: context.omittedDeclaredCount,
    presentCount: context.declaredReadings.filter((r) => r.status === "present")
      .length,
    absentCount: context.declaredReadings.filter((r) => r.status === "absent").length,
    figureAbsentCount: context.declaredReadings.filter(
      (r) => r.figureStatus === "absent",
    ).length,
    undeclaredInstances: listed.instances,
    undeclaredInstanceCount: listed.instanceCount,
    omittedUndeclaredCount: listed.omittedInstanceCount,
    notes: context.notes,
  };
}

export function analyzeDeclaredChiasmus(
  input: ChiasmusDepthInput,
): DeclaredChiasmusResult {
  return buildDeclared(prepare(input));
}

/* ------------------------------------------------------------------ */
/* System                                                              */
/* ------------------------------------------------------------------ */

export interface ChiasmusFormMeeting {
  formIds: [ChiasmusFormId, ChiasmusFormId];
  families: [ChiasmusFamilyId, ChiasmusFamilyId];
  sharedClauseCount: number;
  clauseIndexes: number[];
}

export interface ChiasmusThirdCount {
  third: "beginning" | "middle" | "end";
  writtenLineCount: number;
  clauseCount: number;
  instanceCount: number;
  familyCounts: ChiasmusFamilyCount[];
}

export interface ChiasmusSystemResult {
  presentFormCount: number;
  presentFamilyCount: number;
  meetings: ChiasmusFormMeeting[];
  meetingCount: number;
  omittedMeetingCount: number;
  linkedGroups: ChiasmusFormId[][];
  isolatedFormIds: ChiasmusFormId[];
  thirds: ChiasmusThirdCount[];
  /** Instances in reading order: form and first clause. */
  succession: { formId: ChiasmusFormId; family: ChiasmusFamilyId; clauseIndex: number }[];
  returningTerms: { term: string; family: ChiasmusFamilyId; instanceCount: number }[];
  crowdedClause: {
    clauseIndex: number;
    writtenIndex: number;
    text: string;
    instanceCount: number;
    formIds: ChiasmusFormId[];
  } | null;
  notes: string[];
}

function buildSystem(context: Context): ChiasmusSystemResult {
  const presentFormIds = CHIASMUS_FORM_IDS.filter((id) =>
    context.instances.some((instance) => instance.formId === id),
  );
  const formsByClause = new Map<number, Set<ChiasmusFormId>>();
  for (const instance of context.instances) {
    for (const clauseIndex of instance.clauseIndexes) {
      const set = formsByClause.get(clauseIndex) ?? new Set();
      set.add(instance.formId);
      formsByClause.set(clauseIndex, set);
    }
  }
  const meetingMap = new Map<string, ChiasmusFormMeeting>();
  for (const [clauseIndex, formSet] of [...formsByClause.entries()].sort(
    (x, y) => x[0] - y[0],
  )) {
    const forms = CHIASMUS_FORM_IDS.filter((id) => formSet.has(id));
    for (let x = 0; x < forms.length; x++) {
      for (let y = x + 1; y < forms.length; y++) {
        const key = `${forms[x]}|${forms[y]}`;
        const meeting = meetingMap.get(key) ?? {
          formIds: [forms[x], forms[y]] as [ChiasmusFormId, ChiasmusFormId],
          families: [
            chiasmusFamilyOfForm(forms[x]),
            chiasmusFamilyOfForm(forms[y]),
          ] as [ChiasmusFamilyId, ChiasmusFamilyId],
          sharedClauseCount: 0,
          clauseIndexes: [],
        };
        meeting.sharedClauseCount++;
        meeting.clauseIndexes.push(clauseIndex);
        meetingMap.set(key, meeting);
      }
    }
  }
  const meetings = [...meetingMap.values()].sort(
    (x, y) =>
      y.sharedClauseCount - x.sharedClauseCount ||
      (x.formIds.join("|") < y.formIds.join("|") ? -1 : 1),
  );

  // Linked groups: connected sets of meeting forms.
  const neighbours = new Map<ChiasmusFormId, Set<ChiasmusFormId>>();
  for (const id of presentFormIds) neighbours.set(id, new Set());
  for (const meeting of meetings) {
    neighbours.get(meeting.formIds[0])?.add(meeting.formIds[1]);
    neighbours.get(meeting.formIds[1])?.add(meeting.formIds[0]);
  }
  const visited = new Set<ChiasmusFormId>();
  const linkedGroups: ChiasmusFormId[][] = [];
  for (const id of presentFormIds) {
    if (visited.has(id)) continue;
    const group: ChiasmusFormId[] = [];
    const queue = [id];
    visited.add(id);
    while (queue.length > 0) {
      const current = queue.shift() as ChiasmusFormId;
      group.push(current);
      for (const next of neighbours.get(current) ?? []) {
        if (!visited.has(next)) {
          visited.add(next);
          queue.push(next);
        }
      }
    }
    linkedGroups.push(
      CHIASMUS_FORM_IDS.filter((formId) => group.includes(formId)),
    );
  }
  const isolatedFormIds = presentFormIds.filter(
    (id) => (neighbours.get(id)?.size ?? 0) === 0,
  );

  const thirdIds: ChiasmusThirdCount["third"][] = ["beginning", "middle", "end"];
  const clauseThird = (clauseIndex: number): number => {
    if (context.clauses.length === 0) return 0;
    return Math.min(
      2,
      Math.floor((clauseIndex * 3) / context.clauses.length),
    );
  };
  const thirds = thirdIds.map((third, idx) => {
    const thirdClauses = context.clauses.filter(
      (clause) => clauseThird(clause.index) === idx,
    );
    const thirdInstances = context.instances.filter(
      (instance) => clauseThird(instance.clauseIndexes[0] ?? 0) === idx,
    );
    return {
      third,
      writtenLineCount: new Set(thirdClauses.map((c) => c.writtenIndex)).size,
      clauseCount: thirdClauses.length,
      instanceCount: thirdInstances.length,
      familyCounts: familyCounts(thirdInstances),
    };
  });

  const termCounts = new Map<string, { term: string; family: ChiasmusFamilyId; instanceCount: number }>();
  for (const instance of context.instances) {
    for (const term of new Set(instance.terms)) {
      const key = `${instance.family}|${term}`;
      const row = termCounts.get(key) ?? {
        term,
        family: instance.family,
        instanceCount: 0,
      };
      row.instanceCount++;
      termCounts.set(key, row);
    }
  }

  let crowdedClause: ChiasmusSystemResult["crowdedClause"] = null;
  for (const clause of context.clauses) {
    const standing = context.instances.filter((instance) =>
      instance.clauseIndexes.includes(clause.index),
    );
    if (standing.length === 0) continue;
    if (!crowdedClause || standing.length > crowdedClause.instanceCount) {
      crowdedClause = {
        clauseIndex: clause.index,
        writtenIndex: clause.writtenIndex,
        text: clause.text,
        instanceCount: standing.length,
        formIds: CHIASMUS_FORM_IDS.filter((id) =>
          standing.some((instance) => instance.formId === id),
        ),
      };
    }
  }

  return {
    presentFormCount: presentFormIds.length,
    presentFamilyCount: CHIASMUS_FAMILY_IDS.filter((family) =>
      context.instances.some((instance) => instance.family === family),
    ).length,
    meetings: meetings.slice(0, MAX_CHIASMUS_MEETINGS_LISTED),
    meetingCount: meetings.length,
    omittedMeetingCount: Math.max(0, meetings.length - MAX_CHIASMUS_MEETINGS_LISTED),
    linkedGroups,
    isolatedFormIds,
    thirds,
    succession: context.instances.map((instance) => ({
      formId: instance.formId,
      family: instance.family,
      clauseIndex: instance.clauseIndexes[0] ?? 0,
    })),
    returningTerms: [...termCounts.values()]
      .filter((row) => row.instanceCount >= 2)
      .sort(
        (x, y) =>
          y.instanceCount - x.instanceCount || (x.term < y.term ? -1 : 1),
      ),
    crowdedClause,
    notes: context.notes,
  };
}

export function analyzeChiasmusSystem(
  input: ChiasmusDepthInput,
): ChiasmusSystemResult {
  return buildSystem(prepare(input));
}

/* ------------------------------------------------------------------ */
/* Shapes                                                              */
/* ------------------------------------------------------------------ */

export type ChiasmusShapeId =
  | "exact-mirror"
  | "root-mirror"
  | "nested-mirror"
  | "phrase-mirror"
  | "single-contrast"
  | "balanced-contrast"
  | "construction-contrast"
  | "negation-turn"
  | "parallel-pair"
  | "parallel-triad"
  | "parallel-series-long"
  | "equal-members"
  | "ascending-members"
  | "descending-members"
  | "mirror-inside-parallelism"
  | "contrast-inside-parallelism"
  | "all-three-families"
  | "single-family"
  | "announced-reversal"
  | "announced-contrast"
  | "voices-split-by-family"
  | "declared-absent"
  | "undeclared-instance"
  | "no-catalogued-form";

export interface ChiasmusShapeDefinition {
  id: ChiasmusShapeId;
  name: string;
  tradition: string;
  /** The exact operational rule a match satisfies. */
  definition: string;
  provenance: Provenance;
}

function shape(
  partial: Omit<ChiasmusShapeDefinition, "provenance">,
): ChiasmusShapeDefinition {
  return { ...partial, provenance: CHIASMUS_CATALOG_PROVENANCE };
}

export const CHIASMUS_SHAPES: readonly ChiasmusShapeDefinition[] = [
  shape({ id: "exact-mirror", name: "Exact mirror", tradition: "aphorism and oratory: the locked pair", definition: "At least one exact-chiasmus instance stands in the piece." }),
  shape({ id: "root-mirror", name: "Root mirror", tradition: "the mirror in changed forms", definition: "At least one root-chiasmus instance stands in the piece." }),
  shape({ id: "nested-mirror", name: "Nested mirror", tradition: "ring composition at clause scale", definition: "At least one nested-chiasmus instance stands in the piece." }),
  shape({ id: "phrase-mirror", name: "Phrase mirror", tradition: "balanced prose: members crossing over", definition: "At least one phrase-chiasmus instance stands in the piece." }),
  shape({ id: "single-contrast", name: "Single contrast", tradition: "antithesis standing alone", definition: "Exactly one antithesis-family instance stands in the piece." }),
  shape({ id: "balanced-contrast", name: "Balanced contrast", tradition: "the balanced couplet: opposition in matching members", definition: "At least one balanced-antithesis instance stands in the piece." }),
  shape({ id: "construction-contrast", name: "Construction contrast", tradition: "argument: not this, but that", definition: "At least one contrast-construction instance stands in the piece." }),
  shape({ id: "negation-turn", name: "Negation turn", tradition: "the affirmed frame handed back refused", definition: "At least one negation-contrast instance stands in the piece." }),
  shape({ id: "parallel-pair", name: "Parallel pair", tradition: "the matched couplet", definition: "At least one frame- or skeleton-parallelism pair stands, and no parallel series of three or more." }),
  shape({ id: "parallel-triad", name: "Parallel triad", tradition: "tricolon: pattern set and completed", definition: "At least one parallel series of exactly three members stands in the piece." }),
  shape({ id: "parallel-series-long", name: "Long parallel series", tradition: "the series that keeps building past three", definition: "At least one parallel series of four or more members stands in the piece." }),
  shape({ id: "equal-members", name: "Equal members", tradition: "isocolon: neither side outweighing", definition: "At least one isocolon instance stands in the piece." }),
  shape({ id: "ascending-members", name: "Ascending members", tradition: "the growing series heard as a build", definition: "At least one parallelism instance whose member lengths ascend stands in the piece." }),
  shape({ id: "descending-members", name: "Descending members", tradition: "the shrinking series heard as a landing", definition: "At least one parallelism instance whose member lengths descend stands in the piece." }),
  shape({ id: "mirror-inside-parallelism", name: "Mirror inside parallelism", tradition: "the crossing carried by a matching frame", definition: "A chiasmus instance and a parallelism instance share at least one clause." }),
  shape({ id: "contrast-inside-parallelism", name: "Contrast inside parallelism", tradition: "opposition weighed in matching members", definition: "An antithesis instance and a parallelism instance share at least one clause." }),
  shape({ id: "all-three-families", name: "All three families", tradition: "reversal, opposition, and matching frames in one piece", definition: "At least one instance of each family — chiasmus, antithesis, and parallelism — stands in the piece." }),
  shape({ id: "single-family", name: "Single family", tradition: "one arrangement carrying the whole piece", definition: "Instances stand in exactly one of the three families." }),
  shape({ id: "announced-reversal", name: "Announced reversal", tradition: "the teller naming the turn", definition: "Reversal-announced framing stands within the stated line window of an instance." }),
  shape({ id: "announced-contrast", name: "Announced contrast", tradition: "the teller naming the other side", definition: "Contrast-announced framing stands within the stated line window of an instance." }),
  shape({ id: "voices-split-by-family", name: "Voices split by family", tradition: "dialogue and duet: each voice its own arrangement", definition: "At least two labelled voices stand, each carrying instances, and no family is carried by more than one voice." }),
  shape({ id: "declared-absent", name: "Declared figure absent", tradition: "stated design read against the draft", definition: "At least one declared figure is absent at its stated wording, or absent as its stated form or family." }),
  shape({ id: "undeclared-instance", name: "Undeclared instance", tradition: "the page carrying more than the plan named", definition: "At least one figure is declared, and at least one instance matches no declaration." }),
  shape({ id: "no-catalogued-form", name: "No catalogued form", tradition: "plain style: a tradition of its own", definition: "Written lines stand and no catalogued instance is read in them." }),
];

export const CHIASMUS_SHAPE_IDS: readonly ChiasmusShapeId[] = CHIASMUS_SHAPES.map(
  (entry) => entry.id,
);

export function getChiasmusShape(id: string): ChiasmusShapeDefinition | null {
  return CHIASMUS_SHAPES.find((entry) => entry.id === id) ?? null;
}

export interface ChiasmusShapeMatch {
  shapeId: ChiasmusShapeId;
  name: string;
  definition: string;
  instanceIds: string[];
  writtenIndexes: number[];
  evidence: string[];
}

export interface ChiasmusShapesResult {
  matches: ChiasmusShapeMatch[];
  matchedShapeIds: ChiasmusShapeId[];
  notes: string[];
}

function buildShapes(context: Context): ChiasmusShapesResult {
  const instances = context.instances;
  const byForm = (formId: ChiasmusFormId): ChiasmusInstance[] =>
    instances.filter((instance) => instance.formId === formId);
  const byFamily = (family: ChiasmusFamilyId): ChiasmusInstance[] =>
    instances.filter((instance) => instance.family === family);
  const matches: ChiasmusShapeMatch[] = [];
  const addMatch = (
    shapeId: ChiasmusShapeId,
    evidenceInstances: ChiasmusInstance[],
    evidence: string[],
    writtenIndexes?: number[],
  ): void => {
    const definition = getChiasmusShape(shapeId);
    if (!definition) return;
    matches.push({
      shapeId,
      name: definition.name,
      definition: definition.definition,
      instanceIds: evidenceInstances
        .slice(0, MAX_CHIASMUS_INSTANCES_LISTED)
        .map((instance) => instance.id),
      writtenIndexes:
        writtenIndexes ??
        [...new Set(evidenceInstances.flatMap((i) => i.writtenIndexes))].sort(
          (x, y) => x - y,
        ),
      evidence,
    });
  };
  const termsEvidence = (list: ChiasmusInstance[]): string[] =>
    list.slice(0, 4).map((instance) => `${instance.formId}: ${instance.terms.join(" + ")}`);

  if (byForm("exact-chiasmus").length > 0) {
    addMatch("exact-mirror", byForm("exact-chiasmus"), termsEvidence(byForm("exact-chiasmus")));
  }
  if (byForm("root-chiasmus").length > 0) {
    addMatch("root-mirror", byForm("root-chiasmus"), termsEvidence(byForm("root-chiasmus")));
  }
  if (byForm("nested-chiasmus").length > 0) {
    addMatch("nested-mirror", byForm("nested-chiasmus"), termsEvidence(byForm("nested-chiasmus")));
  }
  if (byForm("phrase-chiasmus").length > 0) {
    addMatch("phrase-mirror", byForm("phrase-chiasmus"), termsEvidence(byForm("phrase-chiasmus")));
  }
  if (byFamily("antithesis").length === 1) {
    addMatch("single-contrast", byFamily("antithesis"), termsEvidence(byFamily("antithesis")));
  }
  if (byForm("balanced-antithesis").length > 0) {
    addMatch("balanced-contrast", byForm("balanced-antithesis"), termsEvidence(byForm("balanced-antithesis")));
  }
  if (byForm("contrast-construction").length > 0) {
    addMatch("construction-contrast", byForm("contrast-construction"), termsEvidence(byForm("contrast-construction")));
  }
  if (byForm("negation-contrast").length > 0) {
    addMatch("negation-turn", byForm("negation-contrast"), termsEvidence(byForm("negation-contrast")));
  }
  const pairs = instances.filter(
    (instance) =>
      instance.formId === "frame-parallelism" ||
      instance.formId === "skeleton-parallelism",
  );
  const series = byForm("parallel-series");
  if (pairs.length > 0 && series.length === 0) {
    addMatch("parallel-pair", pairs, termsEvidence(pairs));
  }
  const triads = series.filter(
    (instance) => instance.memberWordCounts.length === 3,
  );
  if (triads.length > 0) addMatch("parallel-triad", triads, termsEvidence(triads));
  const longSeries = series.filter(
    (instance) => instance.memberWordCounts.length >= 4,
  );
  if (longSeries.length > 0) {
    addMatch("parallel-series-long", longSeries, termsEvidence(longSeries));
  }
  if (byForm("isocolon").length > 0) {
    addMatch("equal-members", byForm("isocolon"), termsEvidence(byForm("isocolon")));
  }
  const ascending = instances.filter(
    (instance) => instance.lengthPattern === "ascending",
  );
  if (ascending.length > 0) {
    addMatch("ascending-members", ascending, termsEvidence(ascending));
  }
  const descending = instances.filter(
    (instance) => instance.lengthPattern === "descending",
  );
  if (descending.length > 0) {
    addMatch("descending-members", descending, termsEvidence(descending));
  }
  const sharesClause = (
    left: ChiasmusInstance[],
    right: ChiasmusInstance[],
  ): ChiasmusInstance[] => {
    const rightClauses = new Set(right.flatMap((i) => i.clauseIndexes));
    return left.filter((instance) =>
      instance.clauseIndexes.some((clauseIndex) => rightClauses.has(clauseIndex)),
    );
  };
  const mirrorsInFrames = sharesClause(byFamily("chiasmus"), byFamily("parallelism"));
  if (mirrorsInFrames.length > 0) {
    addMatch("mirror-inside-parallelism", mirrorsInFrames, termsEvidence(mirrorsInFrames));
  }
  const contrastsInFrames = sharesClause(
    byFamily("antithesis"),
    byFamily("parallelism"),
  );
  if (contrastsInFrames.length > 0) {
    addMatch(
      "contrast-inside-parallelism",
      contrastsInFrames,
      termsEvidence(contrastsInFrames),
    );
  }
  const presentFamilies = CHIASMUS_FAMILY_IDS.filter(
    (family) => byFamily(family).length > 0,
  );
  if (presentFamilies.length === 3) {
    addMatch("all-three-families", instances, [
      "chiasmus, antithesis, and parallelism instances all stand",
    ]);
  }
  if (presentFamilies.length === 1) {
    addMatch("single-family", instances, [
      `only the ${presentFamilies[0]} family stands`,
    ]);
  }
  const announcedReversal = context.framingOccurrences.filter(
    (occurrence) =>
      occurrence.stance === "reversal-announced" && occurrence.nearInstance,
  );
  if (announcedReversal.length > 0) {
    addMatch(
      "announced-reversal",
      [],
      announcedReversal.map((o) => `"${o.form}" stands near an instance`),
      announcedReversal.map((o) => o.writtenIndex),
    );
  }
  const announcedContrast = context.framingOccurrences.filter(
    (occurrence) =>
      occurrence.stance === "contrast-announced" && occurrence.nearInstance,
  );
  if (announcedContrast.length > 0) {
    addMatch(
      "announced-contrast",
      [],
      announcedContrast.map((o) => `"${o.form}" stands near an instance`),
      announcedContrast.map((o) => o.writtenIndex),
    );
  }
  const voices = labelProfiles(
    context,
    (line) => line.voice,
    (instance) => instance.voices,
    (occurrence) => occurrence.voice,
  ).filter((profile) => profile.instanceCount > 0);
  if (voices.length >= 2) {
    const familyVoices = new Map<ChiasmusFamilyId, Set<string>>();
    for (const profile of voices) {
      for (const row of profile.familyCounts) {
        const set = familyVoices.get(row.family) ?? new Set();
        set.add(profile.label);
        familyVoices.set(row.family, set);
      }
    }
    if ([...familyVoices.values()].every((set) => set.size === 1)) {
      addMatch(
        "voices-split-by-family",
        instances.filter((instance) => instance.voices.length > 0),
        voices.map(
          (profile) =>
            `${profile.label}: ${profile.familyCounts.map((r) => r.family).join(", ")}`,
        ),
      );
    }
  }
  const declaredAbsent = context.declaredReadings.filter(
    (reading) => reading.status === "absent" || reading.figureStatus === "absent",
  );
  if (declaredAbsent.length > 0) {
    addMatch(
      "declared-absent",
      [],
      declaredAbsent.map((reading) => `declared "${reading.name}" is absent as stated`),
      declaredAbsent.flatMap((reading) => reading.writtenIndexes),
    );
  }
  if (context.declaredCount > 0 && context.undeclaredInstances.length > 0) {
    addMatch(
      "undeclared-instance",
      context.undeclaredInstances,
      termsEvidence(context.undeclaredInstances),
    );
  }
  if (context.writtenLines.length > 0 && instances.length === 0) {
    addMatch("no-catalogued-form", [], [
      "written lines stand with no catalogued mirror, contrast, or parallel frame read in them",
    ], context.writtenLines.map((line) => line.writtenIndex));
  }

  const shapeOrder = new Map(CHIASMUS_SHAPE_IDS.map((id, idx) => [id, idx]));
  matches.sort(
    (x, y) => (shapeOrder.get(x.shapeId) ?? 0) - (shapeOrder.get(y.shapeId) ?? 0),
  );
  return {
    matches,
    matchedShapeIds: matches.map((match) => match.shapeId),
    notes: context.notes,
  };
}

export function analyzeChiasmusShapes(
  input: ChiasmusDepthInput,
): ChiasmusShapesResult {
  return buildShapes(prepare(input));
}

/* ------------------------------------------------------------------ */
/* Aggregate                                                           */
/* ------------------------------------------------------------------ */

export const CHIASMUS_DEPTH_ASSUMPTIONS: readonly string[] = [
  "Clauses are punctuation segments, not a grammatical parse; successive means the next segment on the same or next source line inside one stanza.",
  "Mirrors require exact or root-kin content terms inside the stated span; the broader grammatical mirror carried by syntax alone is not claimed.",
  "Contrast pairs are a curated, writer-extensible catalog read by stated forms and light spelling variants; opposition built from unlisted terms passes unseen.",
  "Parallelism skeletons are word classes from spelling and a function-word table, not parts of speech; skeleton-only matches stand as candidates.",
  "Root kinship is candidate bases from spelling, not etymology, and derived kin built by suffix is kept apart from the root.",
  "Framing wording is a claim about how to take an arrangement, not a settlement of it, and proximity inside the stated window is not aim.",
  "Declared figures are read at the wording stated; a figure carried in other words reads as absent at its wording, which describes the wording, not the intention.",
  "Unlabelled lines are never assigned a guessed voice or section; header lines name a section only where the writer wrote one.",
  "Counts describe arrangement only; no score, rank, severity, or error field exists in this reading.",
];

export interface ChiasmusDepthAnalysis {
  version: string;
  inventory: ChiasmusInventoryResult;
  mirrors: ChiasmusMirrorsResult;
  contrasts: ChiasmusContrastsResult;
  frames: ChiasmusFramesResult;
  framing: ChiasmusFramingResult;
  declared: DeclaredChiasmusResult;
  system: ChiasmusSystemResult;
  shapes: ChiasmusShapesResult;
  summary: string[];
  assumptions: readonly string[];
}

export function analyzeChiasmusDepth(
  input: ChiasmusDepthInput,
): ChiasmusDepthAnalysis {
  const context = prepare(input);
  const inventory = buildInventory(context);
  const mirrors = buildMirrors(context);
  const contrasts = buildContrasts(context);
  const frames = buildFrames(context);
  const framing = buildFraming(context);
  const declared = buildDeclared(context);
  const system = buildSystem(context);
  const shapes = buildShapes(context);

  const summary: string[] = [];
  if (inventory.writtenLineCount === 0) {
    summary.push("No written lines stand in the piece as supplied.");
  } else {
    summary.push(
      `${inventory.writtenLineCount} written line${inventory.writtenLineCount === 1 ? "" : "s"}, ${inventory.clauseCount} clause${inventory.clauseCount === 1 ? "" : "s"}, ${inventory.wordCount} words read across ${inventory.stanzaCount} stanza${inventory.stanzaCount === 1 ? "" : "s"}.`,
    );
    if (inventory.instanceCount === 0) {
      summary.push(
        "No catalogued mirror, contrast, or parallel frame is read in the piece; plain arrangement is described as it stands.",
      );
    } else {
      const familyText = inventory.familyCounts
        .map((row) => `${row.count} ${row.family}`)
        .join(", ");
      summary.push(
        `${inventory.instanceCount} catalogued instance${inventory.instanceCount === 1 ? "" : "s"} stand (${familyText}) across ${inventory.presentFormIds.length} of ${CHIASMUS_FORMS.length} forms.`,
      );
    }
    if (mirrors.instanceCount > 0) {
      summary.push(
        `Mirrors: ${mirrors.exactCount} exact, ${mirrors.rootCount} root, ${mirrors.phraseCount} phrase, ${mirrors.nestedCount} nested.`,
      );
    }
    if (contrasts.instanceCount > 0) {
      summary.push(
        `Contrasts: ${contrasts.contrastPairCount} pair, ${contrasts.constructionCount} construction, ${contrasts.negationCount} negation, ${contrasts.balancedCount} balanced.`,
      );
    }
    if (frames.instanceCount > 0) {
      summary.push(
        `Frames: ${frames.framePairCount} frame pair${frames.framePairCount === 1 ? "" : "s"}, ${frames.skeletonPairCount} skeleton pair${frames.skeletonPairCount === 1 ? "" : "s"}, ${frames.isocolonCount} isocolon, ${frames.seriesCount} series (longest ${frames.longestSeriesMembers} members).`,
      );
    }
    if (framing.occurrenceCount > 0) {
      summary.push(
        `${framing.occurrenceCount} framing occurrence${framing.occurrenceCount === 1 ? "" : "s"} stand, ${framing.nearInstanceCount} beside an instance inside the stated window.`,
      );
    }
    if (declared.declaredCount > 0) {
      summary.push(
        `${declared.presentCount} of ${declared.declaredCount} declared figures stand at their wording; ${declared.undeclaredInstanceCount} instance${declared.undeclaredInstanceCount === 1 ? "" : "s"} match no declaration.`,
      );
    }
    if (shapes.matchedShapeIds.length > 0) {
      summary.push(
        `Named shapes matched: ${shapes.matchedShapeIds.join(", ")}. Every match is listed; none is declared the piece's form.`,
      );
    }
  }

  return {
    version: CHIASMUS_DEPTH_VERSION,
    inventory,
    mirrors,
    contrasts,
    frames,
    framing,
    declared,
    system,
    shapes,
    summary,
    assumptions: CHIASMUS_DEPTH_ASSUMPTIONS,
  };
}

/* ------------------------------------------------------------------ */
/* Markdown rendering                                                  */
/* ------------------------------------------------------------------ */

function escapeCell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ");
}

export function renderChiasmusDepthMarkdown(
  analysis: ChiasmusDepthAnalysis,
  options?: { title?: string },
): string {
  const title = options?.title?.trim() || "Chiasmus depth reading";
  const lines: string[] = [`# ${title}`, ""];
  for (const sentence of analysis.summary) lines.push(sentence, "");

  lines.push("## Form inventory", "");
  if (analysis.inventory.instances.length === 0) {
    lines.push("No catalogued instance is read in the piece.", "");
  } else {
    lines.push("| Form | Family | Clauses | Terms | Reading |", "| --- | --- | --- | --- | --- |");
    for (const instance of analysis.inventory.instances) {
      lines.push(
        `| ${escapeCell(instance.formId)} | ${instance.family} | ${instance.clauseIndexes.join(", ")} | ${escapeCell(instance.terms.join(" + "))} | ${escapeCell(instance.reading)} |`,
      );
    }
    if (analysis.inventory.omittedInstanceCount > 0) {
      lines.push(
        "",
        `${analysis.inventory.omittedInstanceCount} further instances are counted, not listed.`,
      );
    }
    lines.push("");
  }

  lines.push("## Mirrors", "");
  lines.push(
    `${analysis.mirrors.exactCount} exact, ${analysis.mirrors.rootCount} root, ${analysis.mirrors.phraseCount} phrase, ${analysis.mirrors.nestedCount} nested; ${analysis.mirrors.withinClauseCount} within a clause, ${analysis.mirrors.successiveCount} across successive clauses.`,
    "",
  );
  if (analysis.mirrors.termPairs.length > 0) {
    lines.push(`Term pairs: ${analysis.mirrors.termPairs.join("; ")}.`, "");
  }

  lines.push("## Contrasts", "");
  lines.push(
    `${analysis.contrasts.contrastPairCount} pair, ${analysis.contrasts.constructionCount} construction, ${analysis.contrasts.negationCount} negation, ${analysis.contrasts.balancedCount} balanced, read against ${analysis.contrasts.pairsReadCount} contrast pairs.`,
    "",
  );
  for (const summary of analysis.contrasts.pairSummaries) {
    lines.push(
      `- ${summary.name} (${summary.domain}): ${summary.instanceCount} instance${summary.instanceCount === 1 ? "" : "s"}, ${summary.aThenBCount} a-then-b, ${summary.bThenACount} b-then-a.`,
    );
  }
  if (analysis.contrasts.pairSummaries.length > 0) lines.push("");

  lines.push("## Frames", "");
  lines.push(
    `${analysis.frames.framePairCount} frame pairs, ${analysis.frames.skeletonPairCount} skeleton pairs, ${analysis.frames.isocolonCount} isocolon, ${analysis.frames.seriesCount} series (longest ${analysis.frames.longestSeriesMembers} members, ${analysis.frames.triadCount} triads).`,
    "",
  );

  lines.push("## Framing and voice", "");
  if (analysis.framing.occurrences.length === 0) {
    lines.push("No framing wording is read in the piece.", "");
  } else {
    for (const occurrence of analysis.framing.occurrences) {
      lines.push(
        `- "${occurrence.form}" (${occurrence.stance}) on written line ${occurrence.writtenIndex + 1}${occurrence.nearInstance ? ", beside an instance" : ""}${occurrence.negated ? ", negated" : ""}.`,
      );
    }
    lines.push("");
  }
  for (const profile of analysis.framing.voices) {
    lines.push(
      `- Voice ${profile.label}: ${profile.writtenLineCount} lines, ${profile.instanceCount} instances.`,
    );
  }
  if (analysis.framing.voices.length > 0) lines.push("");

  lines.push("## Declared figures", "");
  if (analysis.declared.readings.length === 0) {
    lines.push("No figures are declared.", "");
  } else {
    for (const reading of analysis.declared.readings) {
      lines.push(`- ${reading.name}: ${reading.reading}`);
    }
    lines.push(
      "",
      `${analysis.declared.undeclaredInstanceCount} instances match no declaration.`,
      "",
    );
  }

  lines.push("## System", "");
  lines.push(
    `${analysis.system.presentFormCount} forms across ${analysis.system.presentFamilyCount} families; ${analysis.system.meetingCount} form meetings inside a clause; ${analysis.system.isolatedFormIds.length} isolated forms.`,
    "",
  );
  if (analysis.system.crowdedClause) {
    lines.push(
      `Most crowded clause: "${analysis.system.crowdedClause.text}" with ${analysis.system.crowdedClause.instanceCount} instances (${analysis.system.crowdedClause.formIds.join(", ")}).`,
      "",
    );
  }

  lines.push("## Named shapes", "");
  if (analysis.shapes.matches.length === 0) {
    lines.push("No named shape matches as its rule is stated.", "");
  } else {
    for (const match of analysis.shapes.matches) {
      lines.push(`- ${match.shapeId} — ${match.name}: ${match.definition}`);
    }
    lines.push("");
  }

  if (analysis.inventory.notes.length > 0) {
    lines.push("## Notes", "");
    for (const note of analysis.inventory.notes) lines.push(`- ${note}`);
    lines.push("");
  }

  lines.push("## Assumptions", "");
  for (const assumption of analysis.assumptions) lines.push(`- ${assumption}`);
  lines.push("");
  return lines.join("\n");
}
