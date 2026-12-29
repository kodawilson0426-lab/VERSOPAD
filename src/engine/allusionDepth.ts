// Allusion depth analyzer (wave 23, lane 2; the borrowed story
// standing behind a line, and how openly the page points at it —
// descriptive readings in the engine's §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this one
// is careful not to re-read it:
//   - engine/symbolDepth.ts reads concrete things (a key, a dove,
//     ash) and the charge their company gives them. An allusion
//     points outward, at a story, figure, place, or event the
//     page does not itself contain: "another Icarus" borrows a
//     fall that happened in somebody else's telling. A phoenix
//     can be read both ways — as a charged thing and as a nod
//     to the old story — and the two modules say different
//     things about it on purpose.
//   - engine/motifDepth.ts reads any element that returns. An
//     allusion need not return at all: one named nod in the last
//     line can carry a piece, and this module reads single
//     appearances as first-class events beside the returning
//     ones.
//   - engine/metaphorDepth.ts reads constructions that set one
//     thing in terms of another. A comparison marker ("like
//     Orpheus") is one way an allusion is framed here, but a
//     bare name with no construction at all ("the rent, the
//     rain, Waterloo") is read too, because the nod needs no
//     frame to borrow its weight.
//   - story/themeDepth.ts and the declared readings elsewhere
//     record what the writer states. Here declared allusions
//     are read against the page the same way: where the stated
//     wording actually stands, which intended associations ever
//     stand near it, and which candidates nobody declared.
// This module asks the allusion questions those leave open, over
// lines that may carry a voice label, a section, and a stanza
// position:
//   - reference inventory: which catalogued references the page
//     carries at all — classical and Norse myth, biblical story,
//     folklore, public-domain literature, history and legend,
//     imagined places, science and invention — which read as
//     candidates, which shared words (eden, atlas, siren) stand
//     as possible mentions only, the domains present, and the
//     associations and counter-readings each reference brings
//     as authored starting points, with the writer's own
//     references added and any entry removable;
//   - signal and framing: every candidate occurrence read for
//     observable cues — a named source or old-story marker, a
//     comparison or epithet frame ("like", "another", "a modern
//     ..."), an explanation standing near, negation or "unlike"
//     turning the nod around, first-person identification,
//     association words from the reference's own entry standing
//     in its company, direct address, possessive company,
//     capitalization, quotation, line position, repetition, a
//     question line, another reference sharing the line — and
//     gathered as inverted, explicitly framed, association-
//     company, or plain-named, with the cues named beside each;
//   - declared allusions: references the writer declares with
//     the associations they intend, read against the page —
//     where the declared forms actually appear, which intended
//     association wordings ever stand near them, which never
//     come near, which declared references are absent at their
//     stated wording, which candidates nobody declared, and
//     where the writer's associations overlap the catalog's;
//   - development and placement: how a reference's framing
//     changes across its appearances (explained early and bare
//     later, or the reverse), the association company it keeps
//     early and late, gaps and absences, thirds, stanza
//     coverage, frame positions, and which voices and sections
//     carry it; and how the domains present shift from the
//     first half of the piece to the second;
//   - reference system: which candidates meet inside a line or
//     a stanza and which never meet, same-domain and cross-
//     domain meetings, isolated references, linked groups,
//     which domains meet, and the most crowded line;
//   - named shapes: exact operational matches for allusion
//     architectures — a single nod, a sustained reference, a
//     framed-then-bare reference, a bare returning reference,
//     an inverted allusion, a crowded field, a cross-domain
//     meeting, a same-domain cluster, a late-arriving
//     reference, a frame reference, a declared reference
//     absent, a candidate nobody declared — every match
//     listed, none declared the piece's meaning.
//
// Descriptive, not a grade: there is deliberately no score, rank,
// severity, or error field anywhere in this module. A piece with
// one bare nod, a piece that explains every reference it makes,
// a piece crowded with borrowed stories, and a piece that
// borrows nothing at all are each described as what they are;
// all of those shapes have long traditions behind them. Counts
// say where a name stands and what stands near it; they say
// nothing about whether a reader will catch the nod, which
// depends on the reader the writer is writing for.
//
// Honesty rules, same as the rest of the engine: a catalogued
// association is an authored starting point from the traditions
// that carried the story, not a fixed meaning — a writer may
// borrow Icarus for the joy of the climb and none of the fall,
// and the declared reading keeps the writer's intended
// associations visibly separate from the catalog's. A candidate
// is a name or phrase standing on the page, not proof of
// allusive intent: a harbour town can write "the atlas" meaning
// the book of maps, which is why shared words standing once,
// plainly, and in lower case read as possible mentions rather
// than candidates. The catalog is a starting vocabulary drawn
// from widely carried stories; a family's, a scene's, or a
// fandom's shared references are invisible until the writer
// adds them, and no entry here claims a reference is known to
// every reader. Form matching gathers inflections by shared
// candidate bases, so "sirens" reads with "siren"; the exact
// forms stand beside every reference so the gathering can be
// re-read. Unlabelled lines are never assigned a guessed voice
// or section, and tables follow occurrence count then first
// appearance, or first appearance alone, never worth.
//
// Pure functions only: no storage, no DOM, no clock, no randomness.

import {
  isMotifStopWord,
  motifWordBases,
  normalizeMotifWord,
  normalizeMotifWords,
} from "./motifDepth";
import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const ALLUSION_DEPTH_VERSION = "allusion-depth-1";

/** Written lines read in one piece; more are counted and named. */
export const MAX_ALLUSION_LINES = 20_000;
/** Word tokens read in one piece; more are counted and named. */
export const MAX_ALLUSION_WORDS = 200_000;
/** Present references listed; the present count stays exact. */
export const MAX_ALLUSIONS_LISTED = 24;
/** Candidates listed per reading; the candidate count stays exact. */
export const MAX_ALLUSION_CANDIDATES_LISTED = 24;
/** Occurrences listed per reference; the occurrence count stays exact. */
export const MAX_ALLUSION_OCCURRENCES_LISTED = 24;
/** Exact forms listed per reference; the form count stays exact. */
export const MAX_ALLUSION_FORMS_LISTED = 12;
/** Co-occurring pairs listed; the pair count stays exact. */
export const MAX_ALLUSION_PAIRS_LISTED = 24;
/**
 * Candidates considered for the system reading, in listing
 * order. Past the cap, pairs and groups describe the candidates
 * considered and the reading says so.
 */
export const MAX_ALLUSION_NETWORK_CANDIDATES = 64;
/** Voice/section rows listed per reference; the row count stays exact. */
export const MAX_ALLUSION_GROUPS_LISTED = 128;
/** Writer-added references read; more are counted and named. */
export const MAX_ADDITIONAL_ALLUSIONS = 64;
/** Declared allusions read; more are counted and named. */
export const MAX_DECLARED_ALLUSIONS = 64;
/** Forms read per declared or writer-added reference. */
export const MAX_ALLUSION_FORMS_PER_ENTRY = 24;
/** Intended associations read per declared allusion. */
export const MAX_DECLARED_ASSOCIATIONS = 12;
/** Associations kept per writer-added reference. */
export const MAX_ALLUSION_ASSOCIATIONS = 12;
/**
 * Appearances a shared word needs to read as a candidate on
 * return alone, without framing or capitalization.
 */
export const DEFAULT_MIN_ALLUSION_OCCURRENCES = 2;
/** Default neighbouring words read as an occurrence's company. */
export const DEFAULT_ALLUSION_CONTEXT_WINDOW = 4;
/**
 * Absence, in written lines with no occurrence, after which a
 * return reads as a return after absence.
 */
export const DEFAULT_ALLUSION_RETURN_ABSENCE_LINES = 3;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type AllusionDepthFeatureId =
  | "reference-inventory"
  | "signal-and-framing"
  | "declared-allusions"
  | "development-and-placement"
  | "reference-system"
  | "named-shapes";

export interface AllusionDepthFeature {
  id: AllusionDepthFeatureId;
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
  version: ALLUSION_DEPTH_VERSION,
  note: "Original authored descriptions of standard allusion shapes; no verse, song, examples, or wording copied from any text.",
};

function feature(
  partial: Omit<AllusionDepthFeature, "provenance">,
): AllusionDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const ALLUSION_DEPTH_FEATURES: readonly AllusionDepthFeature[] = [
  feature({
    id: "reference-inventory",
    name: "Reference inventory (the borrowed stories present)",
    tradition:
      "allusion across lyric, narrative, rap, and song: a name, place, or phrase that borrows the weight of a story the page does not stop to retell",
    definition:
      "Which catalogued references the written lines carry at all, which read as candidates, which shared words stand as possible mentions only, the domains the present references come from, and the authored associations and counter-readings each present reference brings.",
    detection:
      "An authored catalog of references is matched against the lines by form family and by stated phrase, longest wording first where forms overlap, with exact forms kept beside each reference. A distinctive name or phrase reads as a candidate on a single appearance. A shared word — eden, atlas, siren, waterloo — reads as a candidate when it returns the stated number of times, stands framed or inverted, or stands capitalized mid-line; standing once, plainly, and in lower case it reads as a possible mention. Writer-added references join the catalog for the reading, and any entry can be excluded by id, name, or form.",
    limits:
      "The catalog is a starting vocabulary of widely carried stories, not a census of everything a reader might know: a scene's, a family's, or a fandom's shared references are invisible until the writer adds them, and a reference the catalog knows may still pass a given reader by. Associations are stated from the traditions that carried each story and bind no piece — the same Icarus can be borrowed for the climb alone.",
    example: "Icarus twice, a single Waterloo, eden standing plainly once",
  }),
  feature({
    id: "signal-and-framing",
    name: "Signal and framing (how openly the page points)",
    tradition:
      "the framed and the bare allusion: one nod arrives with its source named or its point explained, another is a bare name the reader is trusted to catch",
    definition:
      "Each candidate occurrence read for observable cues — named source, comparison or epithet frame, explanation standing near, negation or \"unlike\", first-person identification, association company, direct address, possessive company, capitalization, quotation, line position, repetition, a question line, another reference in the line — and gathered as inverted, explicitly framed, association-company, or plain-named, with cue counts across the piece.",
    detection:
      "Company is read inside the stated window of neighbouring words in the occurrence's own line. Source, comparison, epithet, identification, and explanation markers are authored wordings matched as normalized sequences; association company is a content word from the reference's own catalog associations standing in the window. Negation and possessive company are read in the few words before the occurrence; capitalization, quotation, line position, repetition, and the question mark are read from the line as written.",
    limits:
      "Cues describe how the page frames the nod, not whether any reader catches it: a bare name can be the loudest reference in a piece for the audience it was written for, and an explained one can still pass by. The window is words, not syntax — a marker belonging to a neighbouring clause counts the same as one aimed at the reference, and the cue list beside each occurrence keeps that visible.",
    example: "\"like Icarus, all climb and no landing\" beside a bare \"Waterloo\"",
  }),
  feature({
    id: "declared-allusions",
    name: "Declared allusions (what the writer says is borrowed)",
    tradition:
      "the writer's own reference list, kept beside the page: this name is borrowed for that, stated in the writer's words and then read against where the writing actually puts it",
    definition:
      "Allusions the writer declares by name, forms, and intended associations, read against the written lines — where each declared form appears, which intended association wordings ever stand near an occurrence, which never come near, which declared references are absent at their stated wording, which candidates no declaration names, and where declared associations overlap the catalog's.",
    detection:
      "Declared forms match as normalized word sequences inside a line, longest form first where forms overlap. An intended association stands near an occurrence when its wording appears within the stated window of the occurrence in the same line; association wordings are also counted across all lines, so one that lives elsewhere in the piece is told apart from one that never appears. Overlap with the catalog is shared content words between the declared associations and the authored associations of the linked catalog reference.",
    limits:
      "A declared form matches its wording, not its referent: the atlas declared and a road atlas named the same way match alike, and the reference returning under another name is missed until that form is declared. Association words standing near an occurrence show the page putting them together; a nod can borrow exactly what its association words never name nearby, and that silence is described, not judged.",
    example: "declared Icarus for the climb and the warning; the climb stands near it, the warning never",
  }),
  feature({
    id: "development-and-placement",
    name: "Development and placement",
    tradition:
      "the returning reference: explained the first time and trusted bare the second, or bare early and unpacked late — the framing itself tells how the piece expects the borrowing to land",
    definition:
      "For each candidate, the sequence of inverted, framed, association-company, and plain-named appearances and how the earliest framing compares with the latest, the association company kept early and late, gaps and absences, thirds, stanza coverage, frame positions, and the voices and sections that carry it; and which domains stand in the first half of the piece against the second.",
    detection:
      "Framing and association company are read in the same stated window as the signal reading, occurrence by occurrence in written order. A framing change is named only when a reference appears at least twice and its first and last context kinds differ. Gaps are differences of written-line positions, so blank lines do not inflate them.",
    limits:
      "Framing is the observable pointing, not the borrowing's force: a reference can grow heavier while its framing stays bare, and an explained return can be a character's voice rather than the piece unpacking itself. Placement counts written lines as laid out; in prose paragraphs, one line can hold a page.",
    example: "\"like Icarus\" in the first verse, a bare \"Icarus\" in the last line",
  }),
  feature({
    id: "reference-system",
    name: "Reference system (meetings and domains)",
    tradition:
      "the web of borrowings: references that meet in a line argue with each other, references kept apart govern separate rooms of a piece, and a piece that borrows from one tradition reads differently from one that borrows across many",
    definition:
      "Pairs of candidates that meet inside one written line or one stanza and pairs that never meet, same-domain and cross-domain meetings, isolated candidates, the linked groups meetings form, which domains meet inside a line, and the most crowded line.",
    detection:
      "Two candidates meet in a line when both have an occurrence in it, however far apart in the line; stanza meetings are counted the same way at stanza grain. Domain meetings count lines holding candidates of two domains. The crowded line is the written line carrying the most distinct candidates, earliest where lines tie.",
    limits:
      "Meeting in a line is co-presence, not relationship: a catalogue line can gather references that never touch in the story, and two borrowings in dialogue across lines never meet here. Domains are the catalog's shelving; a reference carried by several traditions stands in the one domain its entry states, and the writer can move it by adding their own entry and excluding the catalog's.",
    example: "Icarus and Waterloo in one line; the prodigal son kept apart from both",
  }),
  feature({
    id: "named-shapes",
    name: "Named allusion shapes",
    tradition:
      "named allusion architectures across lyric, ballad, novel, rap, and song: the single nod, the sustained reference, the inverted borrowing, the crowded field",
    definition:
      "Exact operational matches for allusion architectures — single nod, sustained reference, framed-then-bare reference, bare returning reference, inverted allusion, crowded field, cross-domain meeting, same-domain cluster, late-arriving reference, frame reference, declared reference absent, candidate nobody declared — each match listed with its evidence.",
    detection:
      "Each shape is a stated test over the inventory, framing, declared, development, and system readings already made; every match is listed in catalog order with the counts and positions that meet the test.",
    limits:
      "A shape match describes architecture, not meaning, genre, or quality, and matching no shape is an ordinary outcome. The tests read the catalog and the declarations as supplied; a reference the catalog does not know and nobody declared takes part in no shape until it is added.",
    example: "inverted allusion and cross-domain meeting, matched together",
  }),
];

export const ALLUSION_DEPTH_FEATURE_IDS: readonly AllusionDepthFeatureId[] =
  ALLUSION_DEPTH_FEATURES.map((f) => f.id);

export function getAllusionDepthFeature(
  id: string,
): AllusionDepthFeature | null {
  return ALLUSION_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Reference domains                                                   */
/* ------------------------------------------------------------------ */

export type AllusionDomainId =
  | "classical-myth"
  | "norse-myth"
  | "biblical-story"
  | "folklore-and-fairy-tale"
  | "literature"
  | "history-and-legend"
  | "imagined-places"
  | "science-and-invention"
  | "writer-added";

export interface AllusionDomain {
  id: AllusionDomainId;
  name: string;
  description: string;
  provenance: Provenance;
}

export const ALLUSION_LEXICON_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: ALLUSION_DEPTH_VERSION,
  note: "Original authored starting catalog of widely carried references, their domains, associations, and counter-readings; names and story facts re-expressed in original wording, no source text copied.",
};

function domain(
  id: AllusionDomainId,
  name: string,
  description: string,
): AllusionDomain {
  return { id, name, description, provenance: ALLUSION_LEXICON_PROVENANCE };
}

export const ALLUSION_DOMAINS: readonly AllusionDomain[] = [
  domain("classical-myth", "Classical myth",
    "Greek and Roman story: heroes, monsters, and the machinery of the old gods."),
  domain("norse-myth", "Norse myth",
    "The northern stories: Odin, Thor, Loki, and the end of the world foretold."),
  domain("biblical-story", "Biblical story",
    "Figures, places, and episodes carried from the Hebrew Bible and the New Testament."),
  domain("folklore-and-fairy-tale", "Folklore and fairy tale",
    "Tales told and retold: glass slippers, beanstalks, and wolves at the door."),
  domain("literature", "Literature",
    "Public-domain books and plays whose figures walk out of their pages."),
  domain("history-and-legend", "History and legend",
    "Named people, battles, and crossings, half record and half retelling."),
  domain("imagined-places", "Imagined places",
    "Places no map holds that writing keeps visiting anyway."),
  domain("science-and-invention", "Science and invention",
    "Named moments and figures from the history of finding things out."),
  domain("writer-added", "Writer-added",
    "References the writer adds for this reading, from whatever shelf they keep."),
];

export const ALLUSION_DOMAIN_IDS: readonly AllusionDomainId[] =
  ALLUSION_DOMAINS.map((entry) => entry.id);

export function getAllusionDomain(id: string): AllusionDomain | null {
  return ALLUSION_DOMAINS.find((entry) => entry.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Reference catalog                                                   */
/* ------------------------------------------------------------------ */

export type AllusionOrigin = "catalog" | "writer-added";

/**
 * How specific a reference's wording is on the page. A
 * distinctive name or phrase points at its story by itself; a
 * shared word also lives an ordinary life (an atlas is a book
 * of maps, a siren is a sound on a street), so it reads as a
 * candidate only with return, framing, or capitalization
 * beside it.
 */
export type AllusionSignal = "distinctive" | "shared-word";

export const ALLUSION_SIGNALS: readonly AllusionSignal[] = [
  "distinctive",
  "shared-word",
];

export interface AllusionCatalogEntry {
  id: string;
  name: string;
  domain: AllusionDomainId;
  origin: AllusionOrigin;
  /** The shelf the reference is borrowed from, in plain language. */
  source: string;
  signal: AllusionSignal;
  /** Base wordings; ordinary inflections are folded back to these. */
  forms: readonly string[];
  /**
   * Associations the story has carried in the traditions that
   * retell it, authored as starting points. They state what the
   * reference has brought elsewhere, never what it must bring
   * here.
   */
  associations: readonly string[];
  /**
   * Counter-readings the same reference has carried — the
   * borrowing turned around, or the ordinary sense that shares
   * the word. A reference with only one stated reading would be
   * a label, not a borrowing.
   */
  counterReadings: readonly string[];
  provenance: Provenance;
}

function reference(
  id: string,
  name: string,
  domainId: AllusionDomainId,
  source: string,
  signal: AllusionSignal,
  forms: readonly string[],
  associations: readonly string[],
  counterReadings: readonly string[],
): AllusionCatalogEntry {
  return {
    id,
    name,
    domain: domainId,
    origin: "catalog",
    source,
    signal,
    forms,
    associations,
    counterReadings,
    provenance: ALLUSION_LEXICON_PROVENANCE,
  };
}

export const ALLUSION_CATALOG: readonly AllusionCatalogEntry[] = [
  // Classical myth
  reference("odysseus", "Odysseus", "classical-myth",
    "the Odyssey tradition", "distinctive", ["odysseus", "ulysses"],
    ["the long way home", "cleverness that survives by patience", "a return nobody expected"],
    ["a wanderer who chose the road over the home", "cleverness that costs everyone travelling with it"]),
  reference("achilles-heel", "Achilles' heel", "classical-myth",
    "the Achilles story", "distinctive", ["achilles heel", "achilles"],
    ["the one weak place in a strong thing", "a greatness with a single opening"],
    ["a small weakness blamed for a whole fall"]),
  reference("trojan-horse", "Trojan horse", "classical-myth",
    "the fall of Troy", "distinctive", ["trojan horse"],
    ["a gift that carries the attack inside it", "a welcome that undoes the welcomer"],
    ["a cleverness admired by the side that used it"]),
  reference("icarus", "Icarus", "classical-myth",
    "the Daedalus and Icarus story", "distinctive", ["icarus"],
    ["the climb toward the sun", "ambition that outflies its equipment", "a fall that was warned about"],
    ["the joy of the climb itself", "a warning told by people who never flew"]),
  reference("prometheus", "Prometheus", "classical-myth",
    "the Prometheus story", "distinctive", ["prometheus"],
    ["fire stolen for humankind", "a gift punished by the powerful", "foresight that suffers for what it gives"],
    ["a theft dressed as generosity", "suffering kept as proof of being right"]),
  reference("pandora", "Pandora's box", "classical-myth",
    "the Pandora story", "distinctive", ["pandora box", "pandora"],
    ["curiosity that releases every trouble at once", "a container that cannot be closed again", "hope left at the bottom"],
    ["a blame laid on the one who opened, not the one who packed it"]),
  reference("medusa", "Medusa", "classical-myth",
    "the Medusa story", "distinctive", ["medusa"],
    ["a gaze that turns the watcher to stone", "a danger met only by reflection"],
    ["a monster made by what was done to her", "a face punished for being looked at"]),
  reference("orpheus", "Orpheus", "classical-myth",
    "the Orpheus and Eurydice story", "distinctive", ["orpheus"],
    ["music that moves the dead", "the look back that loses everything", "grief that goes down to fetch what it lost"],
    ["a love that could not trust the terms", "art asked to do what only time can"]),
  reference("labyrinth", "Labyrinth", "classical-myth",
    "the Minotaur's maze", "shared-word", ["labyrinth", "minotaur"],
    ["a maze with something waiting at the centre", "a way in that is not a way out", "a thread needed to return"],
    ["a puzzle built to be solved", "an ordinary tangle of streets or paperwork"]),
  reference("siren", "Siren", "classical-myth",
    "the sirens of the Odyssey", "shared-word", ["siren"],
    ["a song that draws sailors onto the rocks", "an attraction known to be dangerous"],
    ["a warning sound on a street", "a voice blamed for the listener's steering"]),
  reference("phoenix", "Phoenix", "classical-myth",
    "the phoenix story", "shared-word", ["phoenix"],
    ["rising from its own ashes", "a renewal after total burning", "a life that begins where it ended"],
    ["a place name or a team name", "a rising that skips the grief of the burning"]),
  reference("atlas", "Atlas", "classical-myth",
    "the Titan who holds up the sky", "shared-word", ["atlas"],
    ["the whole weight carried on one set of shoulders", "endurance without relief"],
    ["a book of maps", "a burden nobody asked the carrier to take"]),
  // Norse myth
  reference("odin", "Odin", "norse-myth",
    "the Norse stories", "distinctive", ["odin"],
    ["wisdom bought with an eye", "a wanderer god gathering knowledge", "poetry and war in one figure"],
    ["knowledge hoarded past its use"]),
  reference("thor", "Thor", "norse-myth",
    "the Norse stories", "distinctive", ["thor"],
    ["thunder and the hammer", "strength that answers directly", "a defender of the ordinary world"],
    ["strength that reaches for the hammer first"]),
  reference("loki", "Loki", "norse-myth",
    "the Norse stories", "distinctive", ["loki"],
    ["the trickster inside the hall", "a shape-changer nobody can hold to one story", "mischief that turns to harm"],
    ["the one blamed because blaming is easy", "a wit that keeps the powerful honest"]),
  reference("valhalla", "Valhalla", "norse-myth",
    "the Norse stories", "distinctive", ["valhalla"],
    ["the hall of the chosen slain", "an afterlife of feasting and fighting", "honour measured by how a life ended"],
    ["a glory that only the dead get to enjoy"]),
  reference("ragnarok", "Ragnarok", "norse-myth",
    "the Norse stories", "distinctive", ["ragnarok"],
    ["the foretold end of the gods' world", "a last battle known in advance", "an ending with a world after it"],
    ["an ending used as an excuse to stop tending things"]),
  reference("yggdrasil", "Yggdrasil", "norse-myth",
    "the Norse stories", "distinctive", ["yggdrasil", "world tree"],
    ["the tree that holds the worlds together", "roots and branches connecting everything"],
    ["a connection so large nobody can tend it"]),
  reference("fenrir", "Fenrir", "norse-myth",
    "the Norse stories", "distinctive", ["fenrir"],
    ["the wolf bound until the end of the world", "a danger chained by a trick", "a binding that makes the bound thing worse"],
    ["a creature made monstrous by its chains"]),
  // Biblical story
  reference("eden", "Eden", "biblical-story",
    "the Genesis garden story", "shared-word", ["garden of eden", "eden"],
    ["a first garden before the fall", "an innocence that cannot be re-entered", "a home lost by one act"],
    ["a place name or a person's name", "a paradise imagined by people who never had to tend it"]),
  reference("noahs-ark", "Noah's ark", "biblical-story",
    "the flood story", "distinctive", ["noah ark", "noah"],
    ["a vessel built before the rain", "saving a remnant through the flood", "pairs carried into a washed world"],
    ["a rescue that leaves almost everything behind"]),
  reference("exodus", "Exodus", "biblical-story",
    "the Exodus story", "shared-word", ["exodus"],
    ["a people leaving bondage together", "a departure toward a promised place", "a sea crossed on foot"],
    ["any large leaving", "a departure whose destination disappoints"]),
  reference("moses", "Moses", "biblical-story",
    "the Exodus story", "distinctive", ["moses"],
    ["the lawgiver on the mountain", "a leader who sees the promised land and does not enter", "a reluctant speaker chosen anyway"],
    ["an authority invoked to end argument"]),
  reference("david-and-goliath", "David and Goliath", "biblical-story",
    "the David story", "distinctive", ["david and goliath", "goliath"],
    ["the small challenger against the giant", "a single stone against armour", "an underdog story told by the winners"],
    ["a giant who was only ever a target in the story", "a mismatch romanticized after the fact"]),
  reference("samson", "Samson", "biblical-story",
    "the Samson story", "distinctive", ["samson"],
    ["strength kept in a secret", "a hero undone by what he told", "a last act that brings the house down"],
    ["strength mistaken for wisdom"]),
  reference("jonah", "Jonah", "biblical-story",
    "the Jonah story", "distinctive", ["jonah"],
    ["the runaway swallowed by the great fish", "a message delivered after hiding from it", "three days in the dark"],
    ["a messenger angry that the warning worked"]),
  reference("prodigal-son", "Prodigal son", "biblical-story",
    "the parable of the lost son", "distinctive", ["prodigal son", "prodigal"],
    ["the child who squandered everything and came home", "a welcome that runs to meet the returner", "the brother who stayed and kept accounts"],
    ["a homecoming that skips the repair", "a welcome the stayed-at-home are asked to applaud"]),
  reference("lazarus", "Lazarus", "biblical-story",
    "the Lazarus story", "distinctive", ["lazarus"],
    ["called back from the tomb", "a return from being given up for gone", "a second life nobody planned for"],
    ["a return that is not the same as a healing"]),
  reference("judas", "Judas", "biblical-story",
    "the betrayal story", "distinctive", ["judas"],
    ["betrayal by a kiss", "the friend who sold the friend", "silver counted out for a person"],
    ["a name used to end a person's story at its worst act"]),
  reference("tower-of-babel", "Tower of Babel", "biblical-story",
    "the Babel story", "distinctive", ["tower of babel", "babel"],
    ["a tower built toward heaven", "languages scattered so builders cannot understand each other", "ambition answered with confusion"],
    ["any noisy confusion of voices", "a diversity read only as punishment"]),
  reference("promised-land", "Promised land", "biblical-story",
    "the Exodus and conquest stories", "distinctive", ["promised land"],
    ["a destination promised long before arrival", "a home at the end of wandering", "a promise a generation dies short of"],
    ["a promise used to claim what others already live on"]),
  // Folklore and fairy tale
  reference("cinderella", "Cinderella", "folklore-and-fairy-tale",
    "the Cinderella tale", "distinctive", ["cinderella"],
    ["the overlooked one recognised at last", "a transformation with a midnight deadline", "ashes exchanged for a ballroom"],
    ["a rescue that arrives as a marriage", "a worth proved by fitting the shoe"]),
  reference("glass-slipper", "Glass slipper", "folklore-and-fairy-tale",
    "the Cinderella tale", "distinctive", ["glass slipper"],
    ["the token that identifies the one person", "a fit nobody else can match", "evidence left behind at midnight"],
    ["a test that measures feet, not character"]),
  reference("sleeping-beauty", "Sleeping Beauty", "folklore-and-fairy-tale",
    "the Sleeping Beauty tale", "distinctive", ["sleeping beauty"],
    ["a whole court asleep for a hundred years", "a curse softened but not lifted", "a waking that arrives from outside"],
    ["a life waited out rather than lived"]),
  reference("pied-piper", "Pied Piper", "folklore-and-fairy-tale",
    "the Hamelin tale", "distinctive", ["pied piper"],
    ["the musician who leads the children away", "a debt unpaid and collected in kind", "a tune nobody can refuse to follow"],
    ["a leader blamed for followers who chose the tune"]),
  reference("hansel-and-gretel", "Hansel and Gretel", "folklore-and-fairy-tale",
    "the Hansel and Gretel tale", "distinctive", ["hansel and gretel", "hansel", "gretel"],
    ["children left in the wood", "a trail of crumbs that does not survive", "a house made of sweets with an oven inside"],
    ["a trail laid by someone who expected to be followed back"]),
  reference("rumpelstiltskin", "Rumpelstiltskin", "folklore-and-fairy-tale",
    "the Rumpelstiltskin tale", "distinctive", ["rumpelstiltskin"],
    ["straw spun into gold at a price", "a name that must be guessed to break the bargain", "help that comes back to collect"],
    ["a bargain struck by the desperate and blamed on them later"]),
  reference("beanstalk", "Jack and the beanstalk", "folklore-and-fairy-tale",
    "the Jack tale", "shared-word", ["jack and the beanstalk", "beanstalk"],
    ["a stalk grown overnight into the sky", "a climb into the giant's country", "beans traded for the family cow"],
    ["an ordinary climbing plant", "a theft retold as cleverness"]),
  reference("golden-goose", "Golden goose", "folklore-and-fairy-tale",
    "the golden goose tale", "distinctive", ["golden goose"],
    ["the source of steady wealth", "a gift ruined by grabbing for more at once"],
    ["a living thing read only as income"]),
  reference("big-bad-wolf", "Big bad wolf", "folklore-and-fairy-tale",
    "the wolf tales", "distinctive", ["big bad wolf"],
    ["the predator at the door in disguise", "houses tested by huffing and puffing", "a grandmother's voice that is not hers"],
    ["a wolf doing what wolves do, dressed as a moral"]),
  reference("magic-lamp", "Magic lamp", "folklore-and-fairy-tale",
    "the Aladdin tale", "distinctive", ["magic lamp", "genie"],
    ["three wishes and their wording", "a servant bound to the lamp", "wealth that arrives without work and leaves the same way"],
    ["a wish granted exactly as badly as it was worded"]),
  // Literature
  reference("hamlet", "Hamlet", "literature",
    "Shakespeare's Hamlet", "shared-word", ["hamlet"],
    ["the prince who thinks instead of acting", "a revenge delayed by conscience", "madness performed and then not performed"],
    ["a small village", "delay read as depth when it may be fear"]),
  reference("ophelia", "Ophelia", "literature",
    "Shakespeare's Hamlet", "distinctive", ["ophelia"],
    ["the drowned girl with flowers", "a mind broken by other people's plots", "songs sung past the edge of sense"],
    ["a beauty made out of a drowning"]),
  reference("macbeth", "Macbeth", "literature",
    "Shakespeare's Macbeth", "distinctive", ["macbeth", "lady macbeth"],
    ["ambition that murders its way to a crown", "a prophecy that fulfils itself through the hearer", "hands that will not come clean"],
    ["a warning told by the side that kept the throne"]),
  reference("romeo-and-juliet", "Romeo and Juliet", "literature",
    "Shakespeare's Romeo and Juliet", "distinctive", ["romeo and juliet", "romeo", "juliet"],
    ["young love against feuding houses", "a balcony and a plan that misses by minutes", "a love measured in days"],
    ["a haste mistaken for devotion", "names used for any couple at all"]),
  reference("don-quixote", "Don Quixote", "literature",
    "Cervantes' Don Quixote", "distinctive", ["don quixote", "quixote", "tilting at windmills"],
    ["the knight who charges windmills", "a noble madness fed on old romances", "a squire who sees the inn as it is"],
    ["a delusion honoured because it is kind", "a realism that cannot imagine anything better"]),
  reference("scrooge", "Scrooge", "literature",
    "Dickens' A Christmas Carol", "distinctive", ["scrooge", "ebenezer scrooge"],
    ["the miser visited by three spirits", "a heart thawed in one night", "a name for refusing every warmth"],
    ["a conversion that needs ghosts to do what neighbours could not"]),
  reference("frankenstein", "Frankenstein", "literature",
    "Mary Shelley's Frankenstein", "distinctive", ["frankenstein monster", "frankenstein"],
    ["the maker who abandons what he made", "a creature asking its creator for company", "ambition that will not stay for the consequences"],
    ["the creature's name taken from its maker", "a warning aimed at making rather than at abandoning"]),
  reference("dracula", "Dracula", "literature",
    "Bram Stoker's Dracula", "distinctive", ["dracula"],
    ["the count who must be invited in", "an old hunger travelling to a new city", "a charm that is also a feeding"],
    ["a foreigner read as a monster for arriving"]),
  reference("sherlock-holmes", "Sherlock Holmes", "literature",
    "Arthur Conan Doyle's Holmes stories", "distinctive", ["sherlock holmes", "sherlock"],
    ["deduction from the smallest trace", "a mind that reads a life from a sleeve", "reason performed as theatre"],
    ["a certainty that outruns its evidence"]),
  reference("rabbit-hole", "Rabbit hole", "literature",
    "Lewis Carroll's Alice books", "distinctive", ["down the rabbit hole", "rabbit hole"],
    ["a fall into a world with its own logic", "curiosity that follows the white rabbit", "a descent that keeps getting stranger"],
    ["an ordinary burrow", "a research spiral with no wonder in it"]),
  reference("cheshire-cat", "Cheshire cat", "literature",
    "Lewis Carroll's Alice books", "distinctive", ["cheshire cat"],
    ["the grin that remains after the cat", "guidance that answers in riddles", "a presence that vanishes by degrees"],
    ["a smile with nothing behind it"]),
  reference("white-whale", "White whale", "literature",
    "Melville's Moby-Dick", "distinctive", ["white whale", "moby dick"],
    ["the obsession that sinks the ship", "a captain's revenge against an animal", "a whiteness that means everything and nothing"],
    ["a creature blamed for a man's monomania"]),
  // History and legend
  reference("caesar", "Caesar", "history-and-legend",
    "the Julius Caesar story", "shared-word", ["julius caesar", "caesar"],
    ["ambition crowned and then knifed", "an empire gathered into one name", "a fall arranged by friends"],
    ["a title later rulers borrowed", "a salad, a haircut, a month of the calendar's shadow"]),
  reference("ides-of-march", "Ides of March", "history-and-legend",
    "the assassination of Caesar", "distinctive", ["ides of march"],
    ["a warning about a named day", "a date that arrives exactly as foretold"],
    ["a warning nobody could act on in time"]),
  reference("cleopatra", "Cleopatra", "history-and-legend",
    "the Cleopatra story", "distinctive", ["cleopatra"],
    ["a queen negotiating with empires", "splendour used as statecraft", "a last ruler of an old kingdom"],
    ["a stateswoman retold as only a seduction"]),
  reference("joan-of-arc", "Joan of Arc", "history-and-legend",
    "the Joan of Arc story", "distinctive", ["joan of arc"],
    ["the peasant girl who led armies", "voices that would not be argued down", "a saint made by the fire that killed her"],
    ["a conviction honoured only after it was burned"]),
  reference("robin-hood", "Robin Hood", "history-and-legend",
    "the Robin Hood ballads", "distinctive", ["robin hood"],
    ["the outlaw who robs the rich for the poor", "a greenwood court outside the law", "archery as justice"],
    ["a theft forgiven by its destination"]),
  reference("king-arthur", "King Arthur", "history-and-legend",
    "the Arthurian legends", "distinctive", ["king arthur", "arthur"],
    ["the once and future king", "a round table of equals", "a kingdom that falls from inside"],
    ["a golden age invented by later centuries"]),
  reference("excalibur", "Excalibur", "history-and-legend",
    "the Arthurian legends", "distinctive", ["excalibur"],
    ["the sword that proves the king", "a blade returned to the water", "authority handed over by a lake"],
    ["a legitimacy that depends on a magic object"]),
  reference("holy-grail", "Holy Grail", "history-and-legend",
    "the Grail legends", "distinctive", ["holy grail"],
    ["the cup at the end of the quest", "a search that defines the searchers", "the one object that would heal the land"],
    ["any prize chased past reason", "a quest whose object keeps moving"]),
  reference("camelot", "Camelot", "history-and-legend",
    "the Arthurian legends", "distinctive", ["camelot"],
    ["the shining court before the fall", "a brief age of justice and song", "a place remembered better than it was lived"],
    ["a nostalgia that edits out the ending"]),
  reference("waterloo", "Waterloo", "history-and-legend",
    "the battle of Waterloo", "shared-word", ["waterloo"],
    ["the final defeat after the comeback", "an empire ending in one afternoon", "the battle that names every last stand since"],
    ["a town, a station, a song title", "a defeat read as destiny after the fact"]),
  reference("rubicon", "Rubicon", "history-and-legend",
    "Caesar's crossing of the Rubicon", "shared-word", ["crossing the rubicon", "rubicon"],
    ["the river crossed past returning", "a decision that makes war unavoidable", "the point where deliberation ends"],
    ["an ordinary small river", "a line crossed by accident and named later"]),
  // Imagined places
  reference("atlantis", "Atlantis", "imagined-places",
    "Plato's Atlantis story", "distinctive", ["atlantis"],
    ["the island civilisation under the sea", "a greatness that sank in a day", "a warning dressed as a history"],
    ["a lost place searched for where a parable was meant"]),
  reference("el-dorado", "El Dorado", "imagined-places",
    "the El Dorado legend", "distinctive", ["el dorado"],
    ["the city of gold that recedes as it is approached", "a fortune that organises other people's expeditions"],
    ["a greed that maps itself onto other people's land"]),
  reference("avalon", "Avalon", "imagined-places",
    "the Arthurian legends", "distinctive", ["avalon"],
    ["the island where the wounded king is taken", "a healing place across the water", "a return promised from over the sea"],
    ["a rest that is also a removal from the story"]),
  reference("elysium", "Elysium", "imagined-places",
    "the Greek afterlife stories", "distinctive", ["elysium", "elysian fields"],
    ["the meadow of the blessed dead", "a rest earned by a life", "an afterlife with weather like spring"],
    ["a reward described by the living for their own comfort"]),
  reference("river-styx", "River Styx", "imagined-places",
    "the Greek afterlife stories", "distinctive", ["river styx", "styx"],
    ["the river the dead must cross", "a fare paid to the ferryman", "an oath sworn on unbreakable water"],
    ["a boundary that can be crossed only once"]),
  reference("mount-olympus", "Mount Olympus", "imagined-places",
    "the Greek god stories", "distinctive", ["mount olympus", "olympus"],
    ["the mountain home of the gods", "a height where the powerful quarrel", "weather made by moods above the clouds"],
    ["a real mountain with nobody home"]),
  reference("utopia", "Utopia", "imagined-places",
    "Thomas More's Utopia and the tradition after it", "shared-word", ["utopia"],
    ["the perfect commonwealth on no map", "a society arranged to shame the real one", "a place whose name means no place"],
    ["any plan that assumes people will not be people"]),
  reference("xanadu", "Xanadu", "imagined-places",
    "the Xanadu of travel tale and poem", "distinctive", ["xanadu"],
    ["the pleasure dome decreed into being", "a splendour built by command", "a paradise remembered from a dream"],
    ["a splendour that exists mainly in the telling"]),
  // Science and invention
  reference("newtons-apple", "Newton's apple", "science-and-invention",
    "the Newton apple story", "distinctive", ["newton apple", "isaac newton", "newton"],
    ["the falling apple that starts a theory of everything", "a small observation with universal reach", "gravity noticed in an orchard"],
    ["a story polished by retelling past the orchard's evidence"]),
  reference("eureka", "Eureka", "science-and-invention",
    "the Archimedes story", "shared-word", ["eureka"],
    ["the bath-time discovery shouted in the street", "a solution arriving whole", "a principle found by displacement"],
    ["any sudden idea, shouted or not", "a discovery story with the work edited out"]),
  reference("galileo", "Galileo", "science-and-invention",
    "the Galileo story", "distinctive", ["galileo"],
    ["the telescope turned on the heavens", "a truth recanted under pressure and kept anyway", "moons around another world"],
    ["a martyr story that simplifies the argument it came from"]),
  reference("darwin", "Darwin", "science-and-invention",
    "the Darwin story", "distinctive", ["charles darwin", "darwin"],
    ["finches and the slow shaping of species", "a voyage that rearranged the family tree", "selection without a selector"],
    ["a name used as a slogan by people who never read him"]),
  reference("schrodingers-cat", "Schrödinger's cat", "science-and-invention",
    "the Schrödinger thought experiment", "distinctive",
    ["schrödinger cat", "schrodinger cat", "schrödinger", "schrodinger"],
    ["the cat both alive and dead until looked at", "an observation that settles the state", "a paradox built to embarrass a theory"],
    ["a thought experiment retold as a claim about cats"]),
  reference("apollo-11", "Apollo 11", "science-and-invention",
    "the first Moon landing", "distinctive", ["apollo 11", "moon landing"],
    ["the first footstep on another world", "a small step watched by a planet", "a decade's promise kept on schedule"],
    ["a triumph retold without the people who calculated it"]),
  reference("marie-curie", "Marie Curie", "science-and-invention",
    "the Curie story", "distinctive", ["marie curie", "curie"],
    ["radium glowing in the dark shed", "a discovery that slowly killed its discoverer", "two sciences honoured in one life"],
    ["a devotion praised where protection was owed"]),
  reference("wright-brothers", "Wright brothers", "science-and-invention",
    "the first powered flight story", "distinctive", ["wright brothers", "kitty hawk"],
    ["the bicycle makers who flew first", "twelve seconds that changed the sky", "a machine tested on a windy beach"],
    ["a first flight with a century of gliders edited out"]),
];

export const ALLUSION_CATALOG_IDS: readonly string[] = ALLUSION_CATALOG.map(
  (entry) => entry.id,
);

export function getAllusionCatalogEntry(
  id: string,
): AllusionCatalogEntry | null {
  return ALLUSION_CATALOG.find((entry) => entry.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Framing markers and cues                                            */
/* ------------------------------------------------------------------ */

/**
 * Wording that names the borrowing's source outright — the page
 * telling the reader where the nod points. Matched as
 * normalized word sequences inside a line.
 */
export const ALLUSION_SOURCE_MARKERS: readonly string[] = [
  "in the story of",
  "from the story of",
  "the old story",
  "the old tale",
  "story of",
  "tale of",
  "legend of",
  "myth of",
  "as in",
  "like in",
  "in the bible",
  "in genesis",
  "in exodus",
  "in the odyssey",
  "in the iliad",
  "in shakespeare",
  "in the tale",
  "in the myth",
  "in the legend",
  "as the story goes",
  "as the tale goes",
];

/**
 * Wording that sets the present thing beside the borrowed one
 * as a comparison. Read in the words before an occurrence, or
 * as "than" standing after it.
 */
export const ALLUSION_COMPARISON_MARKERS: readonly string[] = [
  "like",
  "as",
  "just like",
  "same as",
  "no less than",
];

/**
 * Wording that dresses the present thing in the reference's
 * name — "another Icarus", "a modern Scrooge". Read in the few
 * words before an occurrence.
 */
export const ALLUSION_EPITHET_MARKERS: readonly string[] = [
  "another",
  "a modern",
  "modern",
  "a new",
  "new",
  "second",
  "a second",
  "today's",
  "our own",
  "a latter day",
  "latter day",
];

/**
 * Wording that explains the nod standing near it — the page
 * unpacking what the reference brings instead of trusting the
 * name alone.
 */
export const ALLUSION_GLOSS_MARKERS: readonly string[] = [
  "the one who",
  "the one that",
  "known for",
  "remembered for",
  "famous for",
  "stood for",
  "stands for",
  "a symbol of",
  "symbol of",
  "meant",
  "means",
  "in other words",
  "that is",
];

/**
 * Wording that claims the reference as the speaker's own name
 * or role. Read in the few words before an occurrence.
 */
export const ALLUSION_IDENTIFICATION_MARKERS: readonly string[] = [
  "i am",
  "i'm",
  "call me",
  "we are",
  "i was",
  "become",
  "became",
  "playing",
  "cast as",
];

export type AllusionCueId =
  | "named-source"
  | "comparison-frame"
  | "epithet-frame"
  | "explanation-nearby"
  | "inverted"
  | "identification"
  | "association-company"
  | "addressed"
  | "possessive-company"
  | "capitalized"
  | "quoted"
  | "line-opening"
  | "line-closing"
  | "repeated-in-line"
  | "question-line"
  | "co-reference";

/** Cues that make an occurrence read as explicitly framed. */
export const ALLUSION_FRAMING_CUE_IDS: readonly AllusionCueId[] = [
  "named-source",
  "comparison-frame",
  "epithet-frame",
  "explanation-nearby",
  "identification",
];

export interface AllusionCue {
  id: AllusionCueId;
  name: string;
  definition: string;
  limits: string;
  provenance: Provenance;
}

function cue(
  id: AllusionCueId,
  name: string,
  definition: string,
  limits: string,
): AllusionCue {
  return { id, name, definition, limits, provenance: FEATURE_PROVENANCE };
}

export const ALLUSION_CUES: readonly AllusionCue[] = [
  cue("named-source", "Named source",
    "Source wording (\"in the story of\", \"as in\", \"the old tale\") stands within the stated window, the page telling the reader where the nod points.",
    "Source wording near a reference can belong to a neighbouring borrowing; the marker is named beside the occurrence."),
  cue("comparison-frame", "Comparison frame",
    "Comparison wording (\"like\", \"as\", \"just like\") stands in the few words before the occurrence, or \"than\" stands after it — the present thing set beside the borrowed one.",
    "\"As\" and \"like\" do ordinary work in most lines; the marker is named beside the occurrence so the framing can be re-read."),
  cue("epithet-frame", "Epithet frame",
    "Epithet wording (\"another\", \"a modern\", \"a second\") stands in the few words before the occurrence — the present thing dressed in the reference's name.",
    "An epithet can be plain description (\"a new atlas\" for a new book of maps); the marker is named beside the occurrence."),
  cue("explanation-nearby", "Explanation nearby",
    "Explanation wording (\"the one who\", \"known for\", \"stood for\") stands within the stated window, the page unpacking what the reference brings.",
    "Explanation wording can unpack a neighbouring thing rather than the reference; the marker is named beside the occurrence."),
  cue("inverted", "Inverted",
    "A negation (not, no, never, without) or \"unlike\" stands in the few words before the occurrence — the borrowing invoked to be refused or turned around.",
    "Negation before a reference can govern another word in the clause; the negation word is named beside the occurrence."),
  cue("identification", "Identification",
    "Identification wording (\"I am\", \"call me\", \"became\") stands in the few words before the occurrence — the speaker claiming the borrowed name or role.",
    "\"Became\" and \"playing\" also do ordinary work; the marker is named beside the occurrence."),
  cue("association-company", "Association company",
    "A content word from the reference's own catalog associations stands within the stated window — the page putting the story's usual freight beside the name.",
    "Association words arrive by accident as well as by design, and the associations are authored starting points; the words found stand beside the occurrence."),
  cue("addressed", "Addressed",
    "The occurrence is spoken to directly, with \"o\" or \"oh\" immediately before it.",
    "Direct address is read from that one observable shape; apostrophe without the marker is invisible here."),
  cue("possessive-company", "Possessive company",
    "A possessive (her, my, Mara's) stands within two words before the occurrence — the borrowing kept by someone in particular.",
    "Possession can be plain furniture (her atlas, her coat); the cue records keeping, not framing, and does not by itself frame an occurrence."),
  cue("capitalized", "Capitalized",
    "The occurrence is capitalized mid-line, set apart from the ordinary nouns around it — for a shared word, one sign the story sense is meant.",
    "Capitalization can mark a name, a title, or a house style; it is recorded as framing, not as proof of borrowing."),
  cue("quoted", "Quoted",
    "Quotation marks stand immediately around the occurrence in its line — the name held up as a name.",
    "Quotation can mark speech, irony, or a title; the cue records the marks, not their purpose."),
  cue("line-opening", "Line opening",
    "The occurrence opens its written line.",
    "Line position reads the layout as supplied; in prose paragraphs the opening of a line is the opening of a paragraph."),
  cue("line-closing", "Line closing",
    "The occurrence closes its written line, where the ear rests longest.",
    "Line position reads the layout as supplied; a closing name can be there for rhyme or metre alone."),
  cue("repeated-in-line", "Repeated in line",
    "The same reference stands more than once in this written line.",
    "Repetition inside a line can be a list, a refrain fragment, or an insistence; the count beside the occurrence says how often."),
  cue("question-line", "Question line",
    "The occurrence stands in a line carrying a question mark — the borrowing put under inquiry.",
    "The question can be aimed at anything in the line; the cue records the line's shape, not its target."),
  cue("co-reference", "Co-reference",
    "Another candidate reference stands in the same written line — borrowings meeting where the reader can set them against each other.",
    "Co-presence is not relationship: a catalogue line gathers references that may never touch in the story. The other references are named beside the occurrence."),
];

export const ALLUSION_CUE_IDS: readonly AllusionCueId[] = ALLUSION_CUES.map(
  (entry) => entry.id,
);

export function getAllusionCue(id: string): AllusionCue | null {
  return ALLUSION_CUES.find((entry) => entry.id === id) ?? null;
}

export type AllusionContextKind =
  | "inverted"
  | "explicitly-framed"
  | "association-company"
  | "plain-named";

export const ALLUSION_CONTEXT_KINDS: readonly AllusionContextKind[] = [
  "inverted",
  "explicitly-framed",
  "association-company",
  "plain-named",
];

/* ------------------------------------------------------------------ */
/* Word helpers                                                        */
/* ------------------------------------------------------------------ */

/** Lowercase a word, straighten apostrophes, strip a possessive. */
export function normalizeAllusionWord(word: string): string {
  return normalizeMotifWord(word);
}

/** Normalized words of a text: case and punctuation set aside. */
export function normalizeAllusionWords(text: string): string[] {
  return normalizeMotifWords(text);
}

/**
 * Candidate base forms for a word, most literal first. Reference
 * forms match a token when their candidate bases meet, so
 * "sirens" gathers with "siren" and "phoenixes" with "phoenix".
 */
export function allusionWordBases(word: string): string[] {
  return motifWordBases(word);
}

/** A name as a reference id: normalized words joined with hyphens. */
export function allusionIdForName(name: string): string {
  return normalizeAllusionWords(name).join("-");
}

/**
 * The catalog reference a single word belongs to by form family,
 * or null. Catalog order decides where a word could belong to
 * two entries; phrase forms are not read here.
 */
export function catalogAllusionForWord(
  word: string,
): AllusionCatalogEntry | null {
  const bases = new Set(allusionWordBases(word));
  if (bases.size === 0) return null;
  for (const entry of ALLUSION_CATALOG) {
    for (const form of entry.forms) {
      const words = normalizeAllusionWords(form);
      if (words.length !== 1) continue;
      if (allusionWordBases(words[0]).some((base) => bases.has(base))) {
        return entry;
      }
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface AllusionDepthLineInput {
  text: string;
  /** Speaker/voice label as the writer assigned it. */
  voice?: string;
  /** Section label as written, e.g. "Verse 1", "Chapter 3". */
  section?: string;
  /**
   * Stanza the line belongs to. When absent, stanza position is
   * inferred from blank lines; when present it is read as supplied.
   */
  stanzaIndex?: number;
}

export interface DeclaredAllusionInput {
  /** The writer's name for the reference, as stated. */
  name: string;
  /**
   * Wordings the reference appears under, e.g. ["the prodigal",
   * "prodigal son"]. When absent, the name itself is the one
   * form read.
   */
  forms?: readonly string[];
  /**
   * What the writer says the borrowing is for, in the writer's
   * words, e.g. ["the climb", "coming home"]. Read against the
   * page: which of these wordings ever stand near the reference.
   */
  associations?: readonly string[];
}

export interface AdditionalAllusionInput {
  /** The writer's name for the reference, as stated. */
  name: string;
  /** Wordings the reference appears under. Defaults to the name. */
  forms?: readonly string[];
  /** The writer's associations, kept beside the reference. */
  associations?: readonly string[];
  /** Counter-readings the writer states for it. */
  counterReadings?: readonly string[];
  /** Domain for the reading; defaults to writer-added. */
  domain?: AllusionDomainId;
  /** The shelf it is borrowed from, in the writer's words. */
  source?: string;
  /**
   * Whether the wording points at its story by itself
   * (distinctive) or also lives an ordinary life (shared-word).
   * Defaults to distinctive.
   */
  signal?: AllusionSignal;
}

export interface AllusionDepthInput {
  lines: readonly (string | AllusionDepthLineInput)[];
  /**
   * Appearances a shared word needs to read as a candidate on
   * return alone. Distinctive references read as candidates on
   * a single appearance at any minimum. Default 2.
   */
  minOccurrences?: number;
  /**
   * Neighbouring words read as an occurrence's company, each
   * side, inside its own line. Default 4.
   */
  contextWindowWords?: number;
  /**
   * Absence in written lines after which a return reads as a
   * return after absence. Default 3.
   */
  returnAbsenceLines?: number;
  /** Writer-added references joining the catalog for this reading. */
  additionalAllusions?: readonly AdditionalAllusionInput[];
  /**
   * Catalog or writer-added references left out of this reading,
   * named by id, name, or form — for a word the writer uses in
   * a sense the catalog does not mean.
   */
  excludedAllusions?: readonly string[];
  /** Allusions the writer declares, with intended associations. */
  declaredAllusions?: readonly DeclaredAllusionInput[];
}

/** Lines as an input object, a bare line list, or one text block. */
export type AllusionDepthTextInput =
  | string
  | readonly string[]
  | AllusionDepthInput;

/* ------------------------------------------------------------------ */
/* Parsing                                                             */
/* ------------------------------------------------------------------ */

function round4(n: number): number {
  return Math.round(n * 10_000) / 10_000;
}

function plural(n: number, word: string): string {
  return n === 1 ? word : `${word}s`;
}

function share(part: number, whole: number): number {
  return whole === 0 ? 0 : round4(part / whole);
}

function distinctInOrder(values: readonly string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const value of values) {
    if (!seen.has(value)) {
      seen.add(value);
      out.push(value);
    }
  }
  return out;
}

interface ResolvedOptions {
  minOccurrences: number;
  contextWindowWords: number;
  returnAbsenceLines: number;
}

interface AllusionToken {
  text: string;
  normalized: string;
  bases: readonly string[];
  writtenIndex: number;
  tokenIndex: number;
  stanzaIndex: number;
  voice: string | null;
  section: string | null;
  capitalized: boolean;
  possessive: boolean;
  /** Character offsets in the line as supplied. */
  charStart: number;
  charEnd: number;
}

interface AllusionWrittenLine {
  writtenIndex: number;
  lineIndex: number;
  text: string;
  rawText: string;
  stanzaIndex: number;
  positionInStanza: number;
  stanzaLineCount: number;
  voice: string | null;
  section: string | null;
  question: boolean;
  tokens: readonly AllusionToken[];
}

export interface AllusionOccurrence {
  allusionId: string;
  /** Position among this reference's occurrences, from 0. */
  occurrenceIndex: number;
  writtenIndex: number;
  lineIndex: number;
  tokenIndex: number;
  spanWords: number;
  /** Exact wording as written, normalized. */
  form: string;
  /** Exact wording as written, case kept. */
  displayForm: string;
  lineText: string;
  stanzaIndex: number;
  voice: string | null;
  section: string | null;
  cueIds: readonly AllusionCueId[];
  contextKind: AllusionContextKind;
  sourceMarkers: readonly string[];
  comparisonMarkers: readonly string[];
  epithetMarkers: readonly string[];
  glossMarkers: readonly string[];
  identificationMarkers: readonly string[];
  /** Association words from the entry standing in the company. */
  associationWords: readonly string[];
  negationWords: readonly string[];
  possessiveWords: readonly string[];
  /** Other candidate references sharing this written line. */
  coReferenceIds: readonly string[];
}

interface DeclaredAllusion {
  name: string;
  forms: readonly (readonly string[])[];
  formTexts: readonly string[];
  omittedFormCount: number;
  associations: readonly string[];
  omittedAssociationCount: number;
}

interface ParsedInput {
  lines: readonly AllusionWrittenLine[];
  omittedWrittenLineCount: number;
  omittedWordCount: number;
  stanzaCount: number;
  wordCount: number;
  options: ResolvedOptions;
  entries: readonly AllusionCatalogEntry[];
  customAllusionCount: number;
  excludedAllusionCount: number;
  declared: readonly DeclaredAllusion[];
  omittedDeclaredCount: number;
  occurrences: readonly AllusionOccurrence[];
  occurrencesById: ReadonlyMap<string, readonly AllusionOccurrence[]>;
  notes: readonly string[];
}

function normalizeInput(
  input: AllusionDepthTextInput,
): AllusionDepthInput {
  if (typeof input === "string") return { lines: input.split(/\r?\n/) };
  if (Array.isArray(input)) return { lines: input as readonly string[] };
  return input as AllusionDepthInput;
}

function resolveOptions(
  input: AllusionDepthInput,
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
  return {
    minOccurrences: whole(
      input.minOccurrences,
      DEFAULT_MIN_ALLUSION_OCCURRENCES,
      2,
      100,
      "minimum allusion occurrences",
    ),
    contextWindowWords: whole(
      input.contextWindowWords,
      DEFAULT_ALLUSION_CONTEXT_WINDOW,
      1,
      12,
      "context window words",
    ),
    returnAbsenceLines: whole(
      input.returnAbsenceLines,
      DEFAULT_ALLUSION_RETURN_ABSENCE_LINES,
      1,
      1_000,
      "return absence lines",
    ),
  };
}

function parseForms(
  stated: readonly string[] | undefined,
  fallback: string,
  ownerLabel: string,
  notes: string[],
): { forms: string[][]; formTexts: string[]; omittedFormCount: number } {
  const statedForms = stated && stated.length > 0 ? stated : [fallback];
  const forms: string[][] = [];
  const formTexts: string[] = [];
  const seen = new Set<string>();
  let omittedFormCount = 0;
  for (const form of statedForms) {
    const words = normalizeAllusionWords(form ?? "");
    if (words.length === 0) {
      notes.push(
        `A form of ${ownerLabel} held no words and was left out.`,
      );
      continue;
    }
    const key = words.join(" ");
    if (seen.has(key)) continue;
    seen.add(key);
    if (forms.length >= MAX_ALLUSION_FORMS_PER_ENTRY) {
      omittedFormCount++;
      continue;
    }
    forms.push(words);
    formTexts.push(key);
  }
  if (omittedFormCount > 0) {
    notes.push(
      `${omittedFormCount} ${plural(omittedFormCount, "form")} of ${ownerLabel} past the first ${MAX_ALLUSION_FORMS_PER_ENTRY} were counted here and left out of the reading.`,
    );
  }
  return { forms, formTexts, omittedFormCount };
}

function cleanPhrases(
  stated: readonly string[] | undefined,
  cap: number,
): { phrases: string[]; omittedCount: number } {
  const phrases: string[] = [];
  const seen = new Set<string>();
  let omittedCount = 0;
  for (const phrase of stated ?? []) {
    const cleaned = (phrase ?? "").trim();
    if (!cleaned) continue;
    const key = normalizeAllusionWords(cleaned).join(" ");
    if (!key || seen.has(key)) continue;
    seen.add(key);
    if (phrases.length >= cap) {
      omittedCount++;
      continue;
    }
    phrases.push(cleaned);
  }
  return { phrases, omittedCount };
}

function resolveCatalog(
  input: AllusionDepthInput,
  notes: string[],
): {
  entries: AllusionCatalogEntry[];
  customAllusionCount: number;
  excludedAllusionCount: number;
} {
  const additional: AllusionCatalogEntry[] = [];
  const takenIds = new Set(ALLUSION_CATALOG_IDS);
  const takenNames = new Set(
    ALLUSION_CATALOG.map((entry) =>
      normalizeAllusionWords(entry.name).join(" "),
    ),
  );
  let omittedAdditional = 0;
  for (const entry of input.additionalAllusions ?? []) {
    const name = entry?.name?.trim() ?? "";
    if (!name) {
      notes.push(
        "A writer-added reference with no name was left out; a reference is read at the name and forms the writer states.",
      );
      continue;
    }
    const id = allusionIdForName(name);
    const nameKey = normalizeAllusionWords(name).join(" ");
    if (!id || takenIds.has(id) || takenNames.has(nameKey)) {
      notes.push(
        `The writer-added reference "${name}" names a reference already in the catalog and is read once, as the catalog entry. Exclude the catalog entry to read it at the writer's wording instead.`,
      );
      continue;
    }
    if (additional.length >= MAX_ADDITIONAL_ALLUSIONS) {
      omittedAdditional++;
      continue;
    }
    const { formTexts } = parseForms(
      entry.forms,
      name,
      `the writer-added reference "${name}"`,
      notes,
    );
    if (formTexts.length === 0) {
      notes.push(
        `The writer-added reference "${name}" stated no readable form and was left out of the reading.`,
      );
      continue;
    }
    let domainId: AllusionDomainId = "writer-added";
    if (entry.domain !== undefined) {
      if (ALLUSION_DOMAIN_IDS.includes(entry.domain)) {
        domainId = entry.domain;
      } else {
        notes.push(
          `The domain stated for the writer-added reference "${name}" is not a domain this reading knows; it stands under writer-added instead.`,
        );
      }
    }
    let signal: AllusionSignal = "distinctive";
    if (entry.signal !== undefined) {
      if (ALLUSION_SIGNALS.includes(entry.signal)) {
        signal = entry.signal;
      } else {
        notes.push(
          `The signal stated for the writer-added reference "${name}" was set aside; it reads as distinctive, the stated default.`,
        );
      }
    }
    const associations = cleanPhrases(
      entry.associations,
      MAX_ALLUSION_ASSOCIATIONS,
    );
    const counterReadings = cleanPhrases(
      entry.counterReadings,
      MAX_ALLUSION_ASSOCIATIONS,
    );
    takenIds.add(id);
    takenNames.add(nameKey);
    additional.push({
      id,
      name,
      domain: domainId,
      origin: "writer-added",
      source: entry.source?.trim() || "the writer's own shelf",
      signal,
      forms: formTexts,
      associations: associations.phrases,
      counterReadings: counterReadings.phrases,
      provenance: {
        ...ORIGINAL_PROVENANCE,
        version: ALLUSION_DEPTH_VERSION,
        note: "Writer-added reference, read at the name, forms, and associations the writer stated for this reading.",
      },
    });
  }
  if (omittedAdditional > 0) {
    notes.push(
      `${omittedAdditional} writer-added ${plural(omittedAdditional, "reference")} past the first ${MAX_ADDITIONAL_ALLUSIONS} were counted here and left out of the reading.`,
    );
  }

  // Writer-added entries stand before catalog entries, so at the
  // same span the writer's own wording decides.
  let entries = [...additional, ...ALLUSION_CATALOG];
  let excludedAllusionCount = 0;
  const excludedKeys = new Set<string>();
  for (const excluded of input.excludedAllusions ?? []) {
    const key = normalizeAllusionWords(excluded ?? "").join(" ");
    if (key) excludedKeys.add(key);
    const idKey = allusionIdForName(excluded ?? "");
    if (idKey) excludedKeys.add(idKey);
  }
  if (excludedKeys.size > 0) {
    const kept: AllusionCatalogEntry[] = [];
    const excludedNames: string[] = [];
    for (const entry of entries) {
      const keys = [
        entry.id,
        normalizeAllusionWords(entry.name).join(" "),
        ...entry.forms.map((form) =>
          normalizeAllusionWords(form).join(" "),
        ),
      ];
      if (keys.some((key) => excludedKeys.has(key))) {
        excludedAllusionCount++;
        excludedNames.push(entry.name);
      } else {
        kept.push(entry);
      }
    }
    entries = kept;
    if (excludedAllusionCount > 0) {
      notes.push(
        `${excludedAllusionCount} ${plural(excludedAllusionCount, "reference")} (${excludedNames.join(", ")}) ${excludedAllusionCount === 1 ? "was" : "were"} left out of this reading at the writer's direction; the words still count in the piece's word total.`,
      );
    }
  }
  return {
    entries,
    customAllusionCount: additional.length,
    excludedAllusionCount,
  };
}

function parseDeclared(
  input: AllusionDepthInput,
  notes: string[],
): { declared: DeclaredAllusion[]; omittedDeclaredCount: number } {
  const declared: DeclaredAllusion[] = [];
  const seenNames = new Set<string>();
  let omittedDeclaredCount = 0;
  for (const entry of input.declaredAllusions ?? []) {
    const name = entry?.name?.trim() ?? "";
    if (!name) {
      notes.push(
        "A declared allusion with no name was left out; a declaration is read at the name and forms the writer states.",
      );
      continue;
    }
    const nameKey = normalizeAllusionWords(name).join(" ");
    if (seenNames.has(nameKey)) {
      notes.push(
        `The declared allusion "${name}" was stated more than once and is read once, at its first statement.`,
      );
      continue;
    }
    seenNames.add(nameKey);
    if (declared.length >= MAX_DECLARED_ALLUSIONS) {
      omittedDeclaredCount++;
      continue;
    }
    const { forms, formTexts, omittedFormCount } = parseForms(
      entry.forms,
      name,
      `the declared allusion "${name}"`,
      notes,
    );
    if (forms.length === 0) {
      notes.push(
        `The declared allusion "${name}" stated no readable form and was left out of the declared reading.`,
      );
      continue;
    }
    const associations = cleanPhrases(
      entry.associations,
      MAX_DECLARED_ASSOCIATIONS,
    );
    if (associations.omittedCount > 0) {
      notes.push(
        `${associations.omittedCount} intended ${plural(associations.omittedCount, "association")} of the declared allusion "${name}" past the first ${MAX_DECLARED_ASSOCIATIONS} were counted here and left out of the declared reading.`,
      );
    }
    declared.push({
      name,
      forms,
      formTexts,
      omittedFormCount,
      associations: associations.phrases,
      omittedAssociationCount: associations.omittedCount,
    });
  }
  if (omittedDeclaredCount > 0) {
    notes.push(
      `${omittedDeclaredCount} declared ${plural(omittedDeclaredCount, "allusion")} past the first ${MAX_DECLARED_ALLUSIONS} were counted here and left out of the declared reading.`,
    );
  }
  return { declared, omittedDeclaredCount };
}

const WORD_PATTERN = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const NEGATION_WORDS: ReadonlySet<string> = new Set([
  "not", "no", "never", "without", "nor", "none", "unlike",
]);
const POSSESSIVE_WORDS: ReadonlySet<string> = new Set([
  "my", "your", "his", "her", "its", "our", "their",
]);

function basesMeet(
  tokenBases: readonly string[],
  formBases: ReadonlySet<string>,
): boolean {
  return tokenBases.some(
    (base) => base.length >= 3 && formBases.has(base),
  );
}

interface MarkerForm {
  marker: string;
  words: readonly string[];
}

function markerForms(markers: readonly string[]): MarkerForm[] {
  return markers.map((marker) => ({
    marker,
    words: normalizeAllusionWords(marker),
  }));
}

const SOURCE_MARKER_FORMS = markerForms(ALLUSION_SOURCE_MARKERS);
const COMPARISON_MARKER_FORMS = markerForms([
  ...ALLUSION_COMPARISON_MARKERS,
  "than",
]);
const EPITHET_MARKER_FORMS = markerForms(ALLUSION_EPITHET_MARKERS);
const GLOSS_MARKER_FORMS = markerForms(ALLUSION_GLOSS_MARKERS);
const IDENTIFICATION_MARKER_FORMS = markerForms(
  ALLUSION_IDENTIFICATION_MARKERS,
);

/**
 * Markers standing in a line near a span. "window" markers may
 * stand on either side within the stated window; "before"
 * markers must end at or before the span and start within four
 * words of it, so a comparison or epithet is read where it
 * frames the name rather than anywhere in the line. A marker
 * overlapping the span itself never counts.
 */
function markersNear(
  line: AllusionWrittenLine,
  start: number,
  end: number,
  window: number,
  forms: readonly MarkerForm[],
  side: "window" | "before",
): string[] {
  const found: string[] = [];
  for (const form of forms) {
    const span = form.words.length;
    if (span === 0) continue;
    const from =
      side === "before" ? Math.max(0, start - 4) : Math.max(0, start - window);
    const to =
      side === "before"
        ? start - span
        : Math.min(line.tokens.length - span, end + window);
    for (let i = from; i <= to; i++) {
      if (i <= end && i + span - 1 >= start) continue;
      if (
        form.words.every(
          (word, offset) => line.tokens[i + offset].normalized === word,
        )
      ) {
        if (!found.includes(form.marker)) found.push(form.marker);
        break;
      }
    }
  }
  return found;
}

/** Content-word bases of an entry's associations, for company. */
function associationBases(entry: AllusionCatalogEntry): Set<string> {
  const formWords = new Set<string>();
  for (const form of entry.forms) {
    for (const word of normalizeAllusionWords(form)) formWords.add(word);
  }
  const bases = new Set<string>();
  for (const association of entry.associations) {
    for (const word of normalizeAllusionWords(association)) {
      if (word.length < 3 || formWords.has(word)) continue;
      if (isMotifStopWord(word)) continue;
      for (const base of allusionWordBases(word)) {
        if (base.length >= 3) bases.add(base);
      }
    }
  }
  return bases;
}

interface FormMatcher {
  entry: AllusionCatalogEntry;
  formText: string;
  words: readonly string[];
  bases: ReadonlySet<string> | null;
  priority: number;
}

function parseInput(rawInput: AllusionDepthTextInput): ParsedInput {
  const input = normalizeInput(rawInput);
  const notes: string[] = [];
  const options = resolveOptions(input, notes);
  const { entries, customAllusionCount, excludedAllusionCount } =
    resolveCatalog(input, notes);
  const { declared, omittedDeclaredCount } = parseDeclared(input, notes);

  interface DraftLine {
    lineIndex: number;
    text: string;
    rawText: string;
    stanzaIndex: number;
    voice: string | null;
    section: string | null;
    question: boolean;
    rawTokens: {
      text: string;
      normalized: string;
      charStart: number;
      charEnd: number;
    }[];
  }
  const drafts: DraftLine[] = [];
  let omittedWrittenLineCount = 0;
  let omittedWordCount = 0;
  let wordsRead = 0;
  let inferredStanza = 0;
  let afterBlank = false;
  let sawWritten = false;

  const rawLines = (input.lines ?? []).map((line) =>
    typeof line === "string" ? { text: line } : line,
  );
  rawLines.forEach((raw, lineIndex) => {
    const text = raw?.text ?? "";
    const matches = [...text.matchAll(WORD_PATTERN)];
    if (matches.length === 0) {
      afterBlank = true;
      return;
    }
    if (afterBlank && sawWritten) inferredStanza++;
    afterBlank = false;
    sawWritten = true;
    if (drafts.length >= MAX_ALLUSION_LINES) {
      omittedWrittenLineCount++;
      omittedWordCount += matches.length;
      return;
    }
    const rawTokens: DraftLine["rawTokens"] = [];
    for (const match of matches) {
      if (wordsRead >= MAX_ALLUSION_WORDS) {
        omittedWordCount++;
        continue;
      }
      wordsRead++;
      rawTokens.push({
        text: match[0],
        normalized: normalizeAllusionWord(match[0]),
        charStart: match.index,
        charEnd: match.index + match[0].length,
      });
    }
    drafts.push({
      lineIndex,
      text: text.trim(),
      rawText: text,
      stanzaIndex: raw.stanzaIndex ?? inferredStanza,
      voice: raw.voice?.trim() ? raw.voice.trim() : null,
      section: raw.section?.trim() ? raw.section.trim() : null,
      question: text.includes("?"),
      rawTokens,
    });
  });

  const stanzaTotals = new Map<number, number>();
  for (const draft of drafts) {
    stanzaTotals.set(
      draft.stanzaIndex,
      (stanzaTotals.get(draft.stanzaIndex) ?? 0) + 1,
    );
  }
  const stanzaSeen = new Map<number, number>();
  const lines: AllusionWrittenLine[] = drafts.map((draft, writtenIndex) => {
    const positionInStanza = stanzaSeen.get(draft.stanzaIndex) ?? 0;
    stanzaSeen.set(draft.stanzaIndex, positionInStanza + 1);
    const tokens: AllusionToken[] = draft.rawTokens.map(
      (rawToken, tokenIndex) => ({
        text: rawToken.text,
        normalized: rawToken.normalized,
        bases: allusionWordBases(rawToken.normalized),
        writtenIndex,
        tokenIndex,
        stanzaIndex: draft.stanzaIndex,
        voice: draft.voice,
        section: draft.section,
        capitalized:
          /^\p{Lu}/u.test(rawToken.text) &&
          rawToken.text !== rawToken.text.toUpperCase(),
        possessive: /['’]s$/i.test(rawToken.text),
        charStart: rawToken.charStart,
        charEnd: rawToken.charEnd,
      }),
    );
    return {
      writtenIndex,
      lineIndex: draft.lineIndex,
      text: draft.text,
      rawText: draft.rawText,
      stanzaIndex: draft.stanzaIndex,
      positionInStanza,
      stanzaLineCount: stanzaTotals.get(draft.stanzaIndex) ?? 1,
      voice: draft.voice,
      section: draft.section,
      question: draft.question,
      tokens,
    };
  });

  if (omittedWrittenLineCount > 0 || omittedWordCount > 0) {
    notes.push(
      `${omittedWrittenLineCount} written ${plural(omittedWrittenLineCount, "line")} and ${omittedWordCount} ${plural(omittedWordCount, "word")} past the reading caps (${MAX_ALLUSION_LINES} lines, ${MAX_ALLUSION_WORDS} words) were counted here and left out of the readings, so every figure describes the lines and words read.`,
    );
  }

  // Reference occurrences: longest wording first where forms
  // overlap, writer-added entries before catalog entries at the
  // same span, then catalog order. Matchers are indexed by
  // first word and by candidate base so a long piece does not
  // pay for the whole catalog at every token.
  const matchersByKey = new Map<string, FormMatcher[]>();
  const addMatcher = (key: string, matcher: FormMatcher) => {
    const existing = matchersByKey.get(key);
    if (existing) existing.push(matcher);
    else matchersByKey.set(key, [matcher]);
  };
  entries.forEach((entry, priority) => {
    for (const form of entry.forms) {
      const words = normalizeAllusionWords(form);
      if (words.length === 0) continue;
      const matcher: FormMatcher = {
        entry,
        formText: words.join(" "),
        words,
        bases:
          words.length === 1
            ? new Set(
                allusionWordBases(words[0]).filter(
                  (base) => base.length >= 3,
                ),
              )
            : null,
        priority,
      };
      if (matcher.bases !== null) {
        for (const base of matcher.bases) addMatcher(base, matcher);
        addMatcher(words[0], matcher);
      } else {
        addMatcher(words[0], matcher);
      }
    }
  });

  interface RawOccurrence {
    entry: AllusionCatalogEntry;
    line: AllusionWrittenLine;
    tokenIndex: number;
    spanWords: number;
  }
  const rawOccurrences: RawOccurrence[] = [];
  for (const line of lines) {
    let index = 0;
    while (index < line.tokens.length) {
      const token = line.tokens[index];
      const seen = new Set<FormMatcher>();
      let best: FormMatcher | null = null;
      for (const key of [token.normalized, ...token.bases]) {
        for (const matcher of matchersByKey.get(key) ?? []) {
          if (seen.has(matcher)) continue;
          seen.add(matcher);
          const span = matcher.words.length;
          if (index + span > line.tokens.length) continue;
          const matches =
            matcher.bases !== null
              ? basesMeet(token.bases, matcher.bases)
              : matcher.words.every(
                  (word, offset) =>
                    line.tokens[index + offset].normalized === word,
                );
          if (!matches) continue;
          if (
            best === null ||
            span > best.words.length ||
            (span === best.words.length &&
              matcher.priority < best.priority)
          ) {
            best = matcher;
          }
        }
      }
      if (best === null) {
        index++;
        continue;
      }
      rawOccurrences.push({
        entry: best.entry,
        line,
        tokenIndex: index,
        spanWords: best.words.length,
      });
      index += best.words.length;
    }
  }

  const lineReferenceCounts = new Map<string, number>();
  for (const raw of rawOccurrences) {
    const key = `${raw.entry.id}@${raw.line.writtenIndex}`;
    lineReferenceCounts.set(key, (lineReferenceCounts.get(key) ?? 0) + 1);
  }
  const associationBasesById = new Map<string, Set<string>>();
  for (const entry of entries) {
    associationBasesById.set(entry.id, associationBases(entry));
  }

  const window = options.contextWindowWords;
  const occurrenceCountById = new Map<string, number>();
  const occurrences: AllusionOccurrence[] = rawOccurrences.map((raw) => {
    const { line } = raw;
    const start = raw.tokenIndex;
    const end = start + raw.spanWords - 1;
    const sourceMarkers = markersNear(
      line, start, end, window, SOURCE_MARKER_FORMS, "window",
    );
    const comparisonMarkers = markersNear(
      line, start, end, window, COMPARISON_MARKER_FORMS, "before",
    );
    const epithetMarkers = markersNear(
      line, start, end, window, EPITHET_MARKER_FORMS, "before",
    );
    const glossMarkers = markersNear(
      line, start, end, window, GLOSS_MARKER_FORMS, "window",
    );
    const identificationMarkers = markersNear(
      line, start, end, window, IDENTIFICATION_MARKER_FORMS, "before",
    );

    const entryAssociationBases =
      associationBasesById.get(raw.entry.id) ?? new Set<string>();
    const associationWords: string[] = [];
    for (
      let i = Math.max(0, start - window);
      i <= Math.min(line.tokens.length - 1, end + window);
      i++
    ) {
      if (i >= start && i <= end) continue;
      const token = line.tokens[i];
      if (
        basesMeet(token.bases, entryAssociationBases) &&
        !associationWords.includes(token.normalized)
      ) {
        associationWords.push(token.normalized);
      }
    }

    const negationWords: string[] = [];
    for (let i = Math.max(0, start - 3); i < start; i++) {
      const token = line.tokens[i];
      if (
        NEGATION_WORDS.has(token.normalized) &&
        !negationWords.includes(token.normalized)
      ) {
        negationWords.push(token.normalized);
      }
    }
    const possessiveWords: string[] = [];
    for (let i = Math.max(0, start - 2); i < start; i++) {
      const token = line.tokens[i];
      if (
        (POSSESSIVE_WORDS.has(token.normalized) || token.possessive) &&
        !possessiveWords.includes(token.normalized)
      ) {
        possessiveWords.push(token.normalized);
      }
    }

    const spanTokens = line.tokens.slice(start, end + 1);
    const beforeChar = line.rawText
      .slice(0, spanTokens[0].charStart)
      .trimEnd()
      .slice(-1);
    const afterChar = line.rawText
      .slice(spanTokens[spanTokens.length - 1].charEnd)
      .trimStart()
      .slice(0, 1);
    const quoted =
      ["\"", "“", "‘", "'"].includes(beforeChar) &&
      ["\"", "”", "’", "'"].includes(afterChar);

    const cueIds: AllusionCueId[] = [];
    if (sourceMarkers.length > 0) cueIds.push("named-source");
    if (comparisonMarkers.length > 0) cueIds.push("comparison-frame");
    if (epithetMarkers.length > 0) cueIds.push("epithet-frame");
    if (glossMarkers.length > 0) cueIds.push("explanation-nearby");
    if (negationWords.length > 0) cueIds.push("inverted");
    if (identificationMarkers.length > 0) cueIds.push("identification");
    if (associationWords.length > 0) cueIds.push("association-company");
    const before = line.tokens[start - 1];
    if (before && (before.normalized === "o" || before.normalized === "oh")) {
      cueIds.push("addressed");
    }
    if (possessiveWords.length > 0) cueIds.push("possessive-company");
    if (start > 0 && spanTokens.some((token) => token.capitalized)) {
      cueIds.push("capitalized");
    }
    if (quoted) cueIds.push("quoted");
    if (start === 0) cueIds.push("line-opening");
    if (end === line.tokens.length - 1) cueIds.push("line-closing");
    if (
      (lineReferenceCounts.get(`${raw.entry.id}@${line.writtenIndex}`) ?? 0) > 1
    ) {
      cueIds.push("repeated-in-line");
    }
    if (line.question) cueIds.push("question-line");

    const contextKind: AllusionContextKind = cueIds.includes("inverted")
      ? "inverted"
      : cueIds.some((cueId) => ALLUSION_FRAMING_CUE_IDS.includes(cueId))
        ? "explicitly-framed"
        : cueIds.includes("association-company")
          ? "association-company"
          : "plain-named";

    const occurrenceIndex = occurrenceCountById.get(raw.entry.id) ?? 0;
    occurrenceCountById.set(raw.entry.id, occurrenceIndex + 1);
    return {
      allusionId: raw.entry.id,
      occurrenceIndex,
      writtenIndex: line.writtenIndex,
      lineIndex: line.lineIndex,
      tokenIndex: start,
      spanWords: raw.spanWords,
      form: spanTokens.map((token) => token.normalized).join(" "),
      displayForm: spanTokens.map((token) => token.text).join(" "),
      lineText: line.text,
      stanzaIndex: line.stanzaIndex,
      voice: line.voice,
      section: line.section,
      cueIds,
      contextKind,
      sourceMarkers,
      comparisonMarkers,
      epithetMarkers,
      glossMarkers,
      identificationMarkers,
      associationWords,
      negationWords,
      possessiveWords,
      coReferenceIds: [],
    };
  });

  const occurrencesById = new Map<string, AllusionOccurrence[]>();
  for (const occurrence of occurrences) {
    const existing = occurrencesById.get(occurrence.allusionId);
    if (existing) existing.push(occurrence);
    else occurrencesById.set(occurrence.allusionId, [occurrence]);
  }

  // Co-reference is read against candidates, so it is settled
  // after candidacy: another candidate in the same line.
  const candidateIds = new Set<string>();
  for (const entry of entries) {
    const own = occurrencesById.get(entry.id);
    if (own && isCandidate(entry, own, options)) candidateIds.add(entry.id);
  }
  const candidatesByLine = new Map<number, string[]>();
  for (const occurrence of occurrences) {
    if (!candidateIds.has(occurrence.allusionId)) continue;
    const existing = candidatesByLine.get(occurrence.writtenIndex);
    if (existing) {
      if (!existing.includes(occurrence.allusionId)) {
        existing.push(occurrence.allusionId);
      }
    } else {
      candidatesByLine.set(occurrence.writtenIndex, [occurrence.allusionId]);
    }
  }
  for (const occurrence of occurrences) {
    const others = (candidatesByLine.get(occurrence.writtenIndex) ?? [])
      .filter((id) => id !== occurrence.allusionId);
    if (others.length > 0) {
      (occurrence as { coReferenceIds: readonly string[] }).coReferenceIds =
        others;
      if (!occurrence.cueIds.includes("co-reference")) {
        (occurrence as { cueIds: readonly AllusionCueId[] }).cueIds = [
          ...occurrence.cueIds,
          "co-reference",
        ];
      }
    }
  }

  return {
    lines,
    omittedWrittenLineCount,
    omittedWordCount,
    stanzaCount: stanzaTotals.size,
    wordCount: lines.reduce((sum, line) => sum + line.tokens.length, 0),
    options,
    entries,
    customAllusionCount,
    excludedAllusionCount,
    declared,
    omittedDeclaredCount,
    occurrences,
    occurrencesById,
    notes,
  };
}

export type AllusionCandidateReason =
  | "distinctive"
  | "returning-shared-word"
  | "framed-shared-word"
  | "capitalized-shared-word"
  | "possible-shared-word";

function candidateReason(
  entry: AllusionCatalogEntry,
  occurrences: readonly AllusionOccurrence[],
  options: ResolvedOptions,
): AllusionCandidateReason {
  if (entry.signal === "distinctive") return "distinctive";
  if (occurrences.length >= options.minOccurrences) {
    return "returning-shared-word";
  }
  if (
    occurrences.some((occurrence) => occurrence.contextKind !== "plain-named")
  ) {
    return "framed-shared-word";
  }
  if (
    occurrences.some((occurrence) =>
      occurrence.cueIds.includes("capitalized"),
    )
  ) {
    return "capitalized-shared-word";
  }
  return "possible-shared-word";
}

function isCandidate(
  entry: AllusionCatalogEntry,
  occurrences: readonly AllusionOccurrence[],
  options: ResolvedOptions,
): boolean {
  return candidateReason(entry, occurrences, options) !== "possible-shared-word";
}

/* ------------------------------------------------------------------ */
/* Shared statistics                                                   */
/* ------------------------------------------------------------------ */

export interface AllusionGapStats {
  count: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
}

function gapStats(values: readonly number[]): AllusionGapStats {
  if (values.length === 0) {
    return { count: 0, mean: null, median: null, min: null, max: null };
  }
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return {
    count: values.length,
    mean: round4(values.reduce((sum, v) => sum + v, 0) / values.length),
    median: round4(
      sorted.length % 2 === 1
        ? sorted[middle]
        : (sorted[middle - 1] + sorted[middle]) / 2,
    ),
    min: sorted[0],
    max: sorted[sorted.length - 1],
  };
}

function gapsOf(positions: readonly number[]): number[] {
  const gaps: number[] = [];
  for (let i = 1; i < positions.length; i++) {
    gaps.push(positions[i] - positions[i - 1]);
  }
  return gaps;
}

export interface AllusionLabelCount {
  /** Label as written; null gathers the unlabelled lines. */
  label: string | null;
  count: number;
}

function labelCounts(
  labels: readonly (string | null)[],
): AllusionLabelCount[] {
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

export type AllusionThirdId = "beginning" | "middle" | "end";

export const ALLUSION_THIRD_IDS: readonly AllusionThirdId[] = [
  "beginning",
  "middle",
  "end",
];

function thirdOf(writtenIndex: number, lineCount: number): AllusionThirdId {
  if (lineCount <= 0) return "beginning";
  const position = Math.floor((writtenIndex * 3) / lineCount);
  return ALLUSION_THIRD_IDS[Math.min(2, Math.max(0, position))];
}

export interface AllusionThirdCount {
  third: AllusionThirdId;
  count: number;
  shareOfOccurrences: number;
}

function thirdCounts(
  writtenIndexes: readonly number[],
  lineCount: number,
): AllusionThirdCount[] {
  return ALLUSION_THIRD_IDS.map((third) => {
    const count = writtenIndexes.filter(
      (index) => thirdOf(index, lineCount) === third,
    ).length;
    return {
      third,
      count,
      shareOfOccurrences: share(count, writtenIndexes.length),
    };
  });
}

function positionShare(writtenIndex: number, lineCount: number): number {
  return lineCount <= 1 ? 0 : round4(writtenIndex / (lineCount - 1));
}

/* ------------------------------------------------------------------ */
/* 1. Reference inventory                                              */
/* ------------------------------------------------------------------ */

export interface AllusionFormCount {
  form: string;
  count: number;
  writtenIndexes: readonly number[];
}

export interface AllusionSummary {
  id: string;
  name: string;
  domain: AllusionDomainId;
  source: string;
  origin: AllusionOrigin;
  signal: AllusionSignal;
  forms: readonly string[];
  associations: readonly string[];
  counterReadings: readonly string[];
  candidate: boolean;
  candidateReason: AllusionCandidateReason;
  count: number;
  returnCount: number;
  perHundredWords: number;
  formCounts: readonly AllusionFormCount[];
  formCount: number;
  omittedFormCount: number;
  writtenIndexes: readonly number[];
  lineCount: number;
  lineShare: number;
  stanzaIndexes: readonly number[];
  stanzaCount: number;
  stanzaShare: number;
  thirds: readonly AllusionThirdCount[];
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  firstPositionShare: number;
  lastPositionShare: number;
  spanLines: number;
  invertedCount: number;
  framedCount: number;
  associationCompanyCount: number;
  plainCount: number;
  /** Association words found standing near any occurrence. */
  associationWords: readonly string[];
  /** Other candidate references sharing a line with this one. */
  coReferenceIds: readonly string[];
}

export interface AllusionDomainCount {
  domain: AllusionDomainId;
  referenceCount: number;
  candidateCount: number;
  occurrenceCount: number;
  occurrenceShare: number;
  referenceIds: readonly string[];
}

export interface AllusionInventoryResult {
  writtenLineCount: number;
  omittedWrittenLineCount: number;
  omittedWordCount: number;
  stanzaCount: number;
  wordCount: number;
  minOccurrences: number;
  contextWindowWords: number;
  catalogReferenceCount: number;
  customAllusionCount: number;
  excludedAllusionCount: number;
  /** References present, most occurrences then first appearance. */
  presentReferences: readonly AllusionSummary[];
  presentCount: number;
  omittedPresentCount: number;
  candidates: readonly AllusionSummary[];
  candidateCount: number;
  omittedCandidateCount: number;
  /** Shared words standing as possible mentions only. */
  possibleMentions: readonly AllusionSummary[];
  possibleCount: number;
  possibleIds: readonly string[];
  domainCounts: readonly AllusionDomainCount[];
  referenceOccurrenceCount: number;
  candidateOccurrenceCount: number;
  linesWithReference: number;
  linesWithReferenceShare: number;
  linesWithCandidate: number;
  linesWithCandidateShare: number;
  mostReturns: number;
  mostReturnedIds: readonly string[];
  notes: readonly string[];
}

interface ReferenceInternal {
  entry: AllusionCatalogEntry;
  occurrences: readonly AllusionOccurrence[];
  summary: AllusionSummary;
  lineSet: ReadonlySet<number>;
  stanzaSet: ReadonlySet<number>;
}

function buildReferences(parsed: ParsedInput): ReferenceInternal[] {
  const references: ReferenceInternal[] = [];
  for (const entry of parsed.entries) {
    const occurrences = parsed.occurrencesById.get(entry.id);
    if (!occurrences || occurrences.length === 0) continue;
    const writtenIndexes = occurrences.map((occ) => occ.writtenIndex);
    const lineSet = new Set(writtenIndexes);
    const stanzaSet = new Set(occurrences.map((occ) => occ.stanzaIndex));
    const formMap = new Map<string, number[]>();
    for (const occurrence of occurrences) {
      const indexes = formMap.get(occurrence.form);
      if (indexes) indexes.push(occurrence.writtenIndex);
      else formMap.set(occurrence.form, [occurrence.writtenIndex]);
    }
    const allForms: AllusionFormCount[] = [...formMap.entries()]
      .map(([form, indexes]) => ({
        form,
        count: indexes.length,
        writtenIndexes: indexes,
      }))
      .sort(
        (a, b) =>
          b.count - a.count || a.writtenIndexes[0] - b.writtenIndexes[0],
      );
    const reason = candidateReason(entry, occurrences, parsed.options);
    const first = occurrences[0];
    const last = occurrences[occurrences.length - 1];
    references.push({
      entry,
      occurrences,
      lineSet,
      stanzaSet,
      summary: {
        id: entry.id,
        name: entry.name,
        domain: entry.domain,
        source: entry.source,
        origin: entry.origin,
        signal: entry.signal,
        forms: entry.forms,
        associations: entry.associations,
        counterReadings: entry.counterReadings,
        candidate: reason !== "possible-shared-word",
        candidateReason: reason,
        count: occurrences.length,
        returnCount: occurrences.length - 1,
        perHundredWords:
          parsed.wordCount === 0
            ? 0
            : round4((occurrences.length / parsed.wordCount) * 100),
        formCounts: allForms.slice(0, MAX_ALLUSION_FORMS_LISTED),
        formCount: allForms.length,
        omittedFormCount: Math.max(
          0,
          allForms.length - MAX_ALLUSION_FORMS_LISTED,
        ),
        writtenIndexes,
        lineCount: lineSet.size,
        lineShare: share(lineSet.size, parsed.lines.length),
        stanzaIndexes: occurrences.map((occ) => occ.stanzaIndex),
        stanzaCount: stanzaSet.size,
        stanzaShare: share(stanzaSet.size, parsed.stanzaCount),
        thirds: thirdCounts(writtenIndexes, parsed.lines.length),
        firstWrittenIndex: first.writtenIndex,
        lastWrittenIndex: last.writtenIndex,
        firstPositionShare: positionShare(
          first.writtenIndex,
          parsed.lines.length,
        ),
        lastPositionShare: positionShare(
          last.writtenIndex,
          parsed.lines.length,
        ),
        spanLines: last.writtenIndex - first.writtenIndex + 1,
        invertedCount: occurrences.filter(
          (occ) => occ.contextKind === "inverted",
        ).length,
        framedCount: occurrences.filter(
          (occ) => occ.contextKind === "explicitly-framed",
        ).length,
        associationCompanyCount: occurrences.filter(
          (occ) => occ.contextKind === "association-company",
        ).length,
        plainCount: occurrences.filter(
          (occ) => occ.contextKind === "plain-named",
        ).length,
        associationWords: distinctInOrder(
          occurrences.flatMap((occ) => [...occ.associationWords]),
        ),
        coReferenceIds: distinctInOrder(
          occurrences.flatMap((occ) => [...occ.coReferenceIds]),
        ),
      },
    });
  }
  return references.sort(
    (a, b) =>
      b.summary.count - a.summary.count ||
      a.summary.firstWrittenIndex - b.summary.firstWrittenIndex ||
      a.summary.id.localeCompare(b.summary.id),
  );
}

function candidatesOf(
  references: readonly ReferenceInternal[],
): ReferenceInternal[] {
  return references.filter((reference) => reference.summary.candidate);
}

function inventoryResult(
  parsed: ParsedInput,
  references: readonly ReferenceInternal[],
): AllusionInventoryResult {
  const candidates = candidatesOf(references);
  const possible = references.filter(
    (reference) => !reference.summary.candidate,
  );
  const notes = [...parsed.notes];
  if (parsed.lines.length > 0 && references.length === 0) {
    notes.push(
      "No catalogued reference stands in these lines. The catalog is a starting vocabulary of widely carried stories; references from the writer's own shelves read here once they are added.",
    );
  }
  if (possible.length > 0) {
    notes.push(
      `${possible.length} shared ${plural(possible.length, "word")} (${possible.map((r) => r.summary.id).join(", ")}) ${possible.length === 1 ? "stands" : "stand"} as ${possible.length === 1 ? "a possible mention" : "possible mentions"} only: a single plain appearance in lower case, where the ordinary sense of the word reads as readily as the story. Return, framing, or capitalization would read ${possible.length === 1 ? "it" : "them"} as ${possible.length === 1 ? "a candidate" : "candidates"}.`,
    );
  }
  const domainCounts: AllusionDomainCount[] = [];
  for (const domainEntry of ALLUSION_DOMAINS) {
    const inDomain = references.filter(
      (reference) => reference.entry.domain === domainEntry.id,
    );
    if (inDomain.length === 0) continue;
    const occurrenceCount = inDomain.reduce(
      (sum, reference) => sum + reference.summary.count,
      0,
    );
    domainCounts.push({
      domain: domainEntry.id,
      referenceCount: inDomain.length,
      candidateCount: inDomain.filter((r) => r.summary.candidate).length,
      occurrenceCount,
      occurrenceShare: share(occurrenceCount, parsed.occurrences.length),
      referenceIds: inDomain.map((reference) => reference.summary.id),
    });
  }
  const linesWithReference = new Set(
    parsed.occurrences.map((occ) => occ.writtenIndex),
  ).size;
  const candidateIds = new Set(candidates.map((r) => r.summary.id));
  const linesWithCandidate = new Set(
    parsed.occurrences
      .filter((occ) => candidateIds.has(occ.allusionId))
      .map((occ) => occ.writtenIndex),
  ).size;
  const mostReturns =
    candidates.length === 0
      ? 0
      : Math.max(...candidates.map((r) => r.summary.count));
  return {
    writtenLineCount: parsed.lines.length,
    omittedWrittenLineCount: parsed.omittedWrittenLineCount,
    omittedWordCount: parsed.omittedWordCount,
    stanzaCount: parsed.stanzaCount,
    wordCount: parsed.wordCount,
    minOccurrences: parsed.options.minOccurrences,
    contextWindowWords: parsed.options.contextWindowWords,
    catalogReferenceCount: ALLUSION_CATALOG.length,
    customAllusionCount: parsed.customAllusionCount,
    excludedAllusionCount: parsed.excludedAllusionCount,
    presentReferences: references
      .slice(0, MAX_ALLUSIONS_LISTED)
      .map((reference) => reference.summary),
    presentCount: references.length,
    omittedPresentCount: Math.max(
      0,
      references.length - MAX_ALLUSIONS_LISTED,
    ),
    candidates: candidates
      .slice(0, MAX_ALLUSION_CANDIDATES_LISTED)
      .map((reference) => reference.summary),
    candidateCount: candidates.length,
    omittedCandidateCount: Math.max(
      0,
      candidates.length - MAX_ALLUSION_CANDIDATES_LISTED,
    ),
    possibleMentions: possible
      .slice(0, MAX_ALLUSIONS_LISTED)
      .map((reference) => reference.summary),
    possibleCount: possible.length,
    possibleIds: possible.map((reference) => reference.summary.id),
    domainCounts,
    referenceOccurrenceCount: parsed.occurrences.length,
    candidateOccurrenceCount: candidates.reduce(
      (sum, reference) => sum + reference.summary.count,
      0,
    ),
    linesWithReference,
    linesWithReferenceShare: share(linesWithReference, parsed.lines.length),
    linesWithCandidate,
    linesWithCandidateShare: share(linesWithCandidate, parsed.lines.length),
    mostReturns,
    mostReturnedIds: candidates
      .filter((reference) => reference.summary.count === mostReturns)
      .map((reference) => reference.summary.id),
    notes,
  };
}

export function analyzeAllusionInventory(
  input: AllusionDepthTextInput,
): AllusionInventoryResult {
  const parsed = parseInput(input);
  return inventoryResult(parsed, buildReferences(parsed));
}

/* ------------------------------------------------------------------ */
/* 2. Signal and framing                                               */
/* ------------------------------------------------------------------ */

export interface AllusionContextReading {
  id: string;
  name: string;
  domain: AllusionDomainId;
  count: number;
  invertedCount: number;
  framedCount: number;
  associationCompanyCount: number;
  plainCount: number;
  contextKindSequence: readonly AllusionContextKind[];
  occurrences: readonly AllusionOccurrence[];
  omittedOccurrenceCount: number;
}

export interface AllusionCueCount {
  cueId: AllusionCueId;
  count: number;
  shareOfOccurrences: number;
}

export interface AllusionFramedOccurrence {
  allusionId: string;
  writtenIndex: number;
  lineText: string;
  markers: readonly string[];
}

export interface AllusionContextsResult {
  writtenLineCount: number;
  stanzaCount: number;
  wordCount: number;
  contextWindowWords: number;
  candidateCount: number;
  candidateOccurrenceCount: number;
  invertedCount: number;
  framedCount: number;
  associationCompanyCount: number;
  plainCount: number;
  invertedShare: number;
  framedShare: number;
  associationCompanyShare: number;
  plainShare: number;
  cueCounts: readonly AllusionCueCount[];
  framedOccurrences: readonly AllusionFramedOccurrence[];
  invertedOccurrences: readonly AllusionFramedOccurrence[];
  references: readonly AllusionContextReading[];
  omittedCandidateCount: number;
  notes: readonly string[];
}

function contextsResult(
  parsed: ParsedInput,
  references: readonly ReferenceInternal[],
): AllusionContextsResult {
  const candidates = candidatesOf(references);
  const occurrences = candidates.flatMap((reference) => [
    ...reference.occurrences,
  ]);
  const countKind = (kind: AllusionContextKind) =>
    occurrences.filter((occ) => occ.contextKind === kind).length;
  const invertedCount = countKind("inverted");
  const framedCount = countKind("explicitly-framed");
  const associationCompanyCount = countKind("association-company");
  const plainCount = countKind("plain-named");
  const framedOccurrences = occurrences
    .filter((occ) => occ.contextKind === "explicitly-framed")
    .sort(
      (a, b) =>
        a.writtenIndex - b.writtenIndex || a.tokenIndex - b.tokenIndex,
    )
    .map((occ) => ({
      allusionId: occ.allusionId,
      writtenIndex: occ.writtenIndex,
      lineText: occ.lineText,
      markers: distinctInOrder([
        ...occ.sourceMarkers,
        ...occ.comparisonMarkers,
        ...occ.epithetMarkers,
        ...occ.glossMarkers,
        ...occ.identificationMarkers,
      ]),
    }));
  const invertedOccurrences = occurrences
    .filter((occ) => occ.contextKind === "inverted")
    .sort(
      (a, b) =>
        a.writtenIndex - b.writtenIndex || a.tokenIndex - b.tokenIndex,
    )
    .map((occ) => ({
      allusionId: occ.allusionId,
      writtenIndex: occ.writtenIndex,
      lineText: occ.lineText,
      markers: [...occ.negationWords],
    }));
  return {
    writtenLineCount: parsed.lines.length,
    stanzaCount: parsed.stanzaCount,
    wordCount: parsed.wordCount,
    contextWindowWords: parsed.options.contextWindowWords,
    candidateCount: candidates.length,
    candidateOccurrenceCount: occurrences.length,
    invertedCount,
    framedCount,
    associationCompanyCount,
    plainCount,
    invertedShare: share(invertedCount, occurrences.length),
    framedShare: share(framedCount, occurrences.length),
    associationCompanyShare: share(
      associationCompanyCount,
      occurrences.length,
    ),
    plainShare: share(plainCount, occurrences.length),
    cueCounts: ALLUSION_CUE_IDS.map((cueId) => {
      const count = occurrences.filter((occ) =>
        occ.cueIds.includes(cueId),
      ).length;
      return {
        cueId,
        count,
        shareOfOccurrences: share(count, occurrences.length),
      };
    }),
    framedOccurrences,
    invertedOccurrences,
    references: candidates
      .slice(0, MAX_ALLUSION_CANDIDATES_LISTED)
      .map((reference) => ({
        id: reference.summary.id,
        name: reference.summary.name,
        domain: reference.summary.domain,
        count: reference.summary.count,
        invertedCount: reference.summary.invertedCount,
        framedCount: reference.summary.framedCount,
        associationCompanyCount:
          reference.summary.associationCompanyCount,
        plainCount: reference.summary.plainCount,
        contextKindSequence: reference.occurrences.map(
          (occ) => occ.contextKind,
        ),
        occurrences: reference.occurrences.slice(
          0,
          MAX_ALLUSION_OCCURRENCES_LISTED,
        ),
        omittedOccurrenceCount: Math.max(
          0,
          reference.occurrences.length - MAX_ALLUSION_OCCURRENCES_LISTED,
        ),
      })),
    omittedCandidateCount: Math.max(
      0,
      candidates.length - MAX_ALLUSION_CANDIDATES_LISTED,
    ),
    notes: [...parsed.notes],
  };
}

export function analyzeAllusionContexts(
  input: AllusionDepthTextInput,
): AllusionContextsResult {
  const parsed = parseInput(input);
  return contextsResult(parsed, buildReferences(parsed));
}

/* ------------------------------------------------------------------ */
/* 3. Declared allusions                                               */
/* ------------------------------------------------------------------ */

export interface DeclaredAllusionOccurrence {
  writtenIndex: number;
  lineIndex: number;
  tokenIndex: number;
  spanWords: number;
  form: string;
  displayForm: string;
  lineText: string;
  stanzaIndex: number;
  voice: string | null;
  section: string | null;
  /** Intended associations whose wording stands near this occurrence. */
  nearAssociations: readonly string[];
}

export interface DeclaredAssociationReading {
  association: string;
  nearOccurrenceCount: number;
  nearWrittenIndexes: readonly number[];
  lineCountWithAssociation: number;
  linesWithAssociationWithoutReference: number;
  firstNearWrittenIndex: number | null;
  lastNearWrittenIndex: number | null;
}

export interface DeclaredAllusionReading {
  name: string;
  /** Catalog reference the declaration links to, where one matches. */
  catalogId: string | null;
  forms: readonly string[];
  omittedFormCount: number;
  associations: readonly string[];
  omittedAssociationCount: number;
  present: boolean;
  count: number;
  writtenIndexes: readonly number[];
  formCounts: readonly AllusionFormCount[];
  occurrences: readonly DeclaredAllusionOccurrence[];
  omittedOccurrenceCount: number;
  associationReadings: readonly DeclaredAssociationReading[];
  associationsNearCount: number;
  associationsNeverNear: readonly string[];
  firstHalfAssociations: readonly string[];
  secondHalfAssociations: readonly string[];
  addedAssociations: readonly string[];
  setAsideAssociations: readonly string[];
  conventionalAssociations: readonly string[];
  /** Content words shared with the catalog entry's associations. */
  associationOverlapWords: readonly string[];
}

export interface DeclaredAllusionsResult {
  writtenLineCount: number;
  stanzaCount: number;
  wordCount: number;
  contextWindowWords: number;
  declaredCount: number;
  omittedDeclaredCount: number;
  presentDeclaredCount: number;
  absentNames: readonly string[];
  candidateCount: number;
  declaredCandidateIds: readonly string[];
  undeclaredCandidateIds: readonly string[];
  undeclaredCandidateCount: number;
  declared: readonly DeclaredAllusionReading[];
  notes: readonly string[];
}

function declaredCatalogLink(
  declared: DeclaredAllusion,
  entries: readonly AllusionCatalogEntry[],
): AllusionCatalogEntry | null {
  const nameKey = normalizeAllusionWords(declared.name).join(" ");
  for (const entry of entries) {
    const keys = [
      entry.id,
      normalizeAllusionWords(entry.name).join(" "),
      ...entry.forms.map((form) =>
        normalizeAllusionWords(form).join(" "),
      ),
    ];
    if (
      keys.includes(nameKey) ||
      declared.formTexts.some((form) => keys.includes(form))
    ) {
      return entry;
    }
  }
  for (const form of declared.forms) {
    if (form.length === 1) {
      const entry = catalogAllusionForWord(form[0]);
      if (entry && entries.some((candidate) => candidate.id === entry.id)) {
        return entry;
      }
    }
  }
  return null;
}

interface SequenceMatch {
  writtenIndex: number;
  tokenIndex: number;
  spanWords: number;
}

function sequenceMatches(
  parsed: ParsedInput,
  words: readonly string[],
): SequenceMatch[] {
  const matches: SequenceMatch[] = [];
  if (words.length === 0) return matches;
  for (const line of parsed.lines) {
    for (let i = 0; i + words.length <= line.tokens.length; i++) {
      if (
        words.every(
          (word, offset) => line.tokens[i + offset].normalized === word,
        )
      ) {
        matches.push({
          writtenIndex: line.writtenIndex,
          tokenIndex: i,
          spanWords: words.length,
        });
      }
    }
  }
  return matches;
}

function declaredResult(
  parsed: ParsedInput,
  references: readonly ReferenceInternal[],
): DeclaredAllusionsResult {
  const candidates = candidatesOf(references);
  const window = parsed.options.contextWindowWords;
  const readings: DeclaredAllusionReading[] = [];
  const declaredCandidateIds: string[] = [];

  for (const declared of parsed.declared) {
    // Longest declared form first where forms overlap in a line.
    const formOrder = declared.forms
      .map((words, index) => ({ words, index }))
      .sort((a, b) => b.words.length - a.words.length || a.index - b.index);
    interface RawDeclared {
      line: AllusionWrittenLine;
      tokenIndex: number;
      spanWords: number;
      form: string;
    }
    const rawOccurrences: RawDeclared[] = [];
    for (const line of parsed.lines) {
      let index = 0;
      while (index < line.tokens.length) {
        let matched: (typeof formOrder)[number] | null = null;
        for (const form of formOrder) {
          if (index + form.words.length > line.tokens.length) continue;
          if (
            form.words.every(
              (word, offset) =>
                line.tokens[index + offset].normalized === word,
            )
          ) {
            matched = form;
            break;
          }
        }
        if (matched === null) {
          index++;
          continue;
        }
        rawOccurrences.push({
          line,
          tokenIndex: index,
          spanWords: matched.words.length,
          form: declared.formTexts[matched.index],
        });
        index += matched.words.length;
      }
    }

    const associationWordings = declared.associations.map((association) =>
      normalizeAllusionWords(association),
    );
    const associationMatches = associationWordings.map((words) =>
      sequenceMatches(parsed, words),
    );
    const nearFor = (
      raw: RawDeclared,
      associationIndex: number,
    ): boolean => {
      const start = raw.tokenIndex;
      const end = start + raw.spanWords - 1;
      return associationMatches[associationIndex].some((match) => {
        if (match.writtenIndex !== raw.line.writtenIndex) return false;
        const matchEnd = match.tokenIndex + match.spanWords - 1;
        if (match.tokenIndex <= end && matchEnd >= start) return false;
        return (
          matchEnd >= start - window && match.tokenIndex <= end + window
        );
      });
    };

    const occurrences: DeclaredAllusionOccurrence[] = rawOccurrences.map(
      (raw) => ({
        writtenIndex: raw.line.writtenIndex,
        lineIndex: raw.line.lineIndex,
        tokenIndex: raw.tokenIndex,
        spanWords: raw.spanWords,
        form: raw.form,
        displayForm: raw.line.tokens
          .slice(raw.tokenIndex, raw.tokenIndex + raw.spanWords)
          .map((token) => token.text)
          .join(" "),
        lineText: raw.line.text,
        stanzaIndex: raw.line.stanzaIndex,
        voice: raw.line.voice,
        section: raw.line.section,
        nearAssociations: declared.associations.filter((_, index) =>
          nearFor(raw, index),
        ),
      }),
    );

    const referenceLines = new Set(
      occurrences.map((occ) => occ.writtenIndex),
    );
    const associationReadings: DeclaredAssociationReading[] =
      declared.associations.map((association, index) => {
        const near = occurrences.filter((occ) =>
          occ.nearAssociations.includes(association),
        );
        const associationLines = new Set(
          associationMatches[index].map((match) => match.writtenIndex),
        );
        return {
          association,
          nearOccurrenceCount: near.length,
          nearWrittenIndexes: near.map((occ) => occ.writtenIndex),
          lineCountWithAssociation: associationLines.size,
          linesWithAssociationWithoutReference: [...associationLines].filter(
            (lineIndex) => !referenceLines.has(lineIndex),
          ).length,
          firstNearWrittenIndex:
            near.length === 0 ? null : near[0].writtenIndex,
          lastNearWrittenIndex:
            near.length === 0 ? null : near[near.length - 1].writtenIndex,
        };
      });

    const half = Math.floor(occurrences.length / 2);
    const firstHalf = occurrences.slice(0, half);
    const secondHalf = occurrences.slice(half);
    const firstHalfAssociations = distinctInOrder(
      firstHalf.flatMap((occ) => [...occ.nearAssociations]),
    );
    const secondHalfAssociations = distinctInOrder(
      secondHalf.flatMap((occ) => [...occ.nearAssociations]),
    );

    const link = declaredCatalogLink(declared, parsed.entries);
    if (
      link &&
      candidates.some((reference) => reference.summary.id === link.id) &&
      !declaredCandidateIds.includes(link.id)
    ) {
      declaredCandidateIds.push(link.id);
    }
    const declaredContentWords = new Set<string>();
    for (const association of declared.associations) {
      for (const word of normalizeAllusionWords(association)) {
        if (word.length >= 3 && !isMotifStopWord(word)) {
          declaredContentWords.add(word);
        }
      }
    }
    const overlapWords: string[] = [];
    if (link) {
      for (const association of link.associations) {
        for (const word of normalizeAllusionWords(association)) {
          if (
            declaredContentWords.has(word) &&
            !overlapWords.includes(word)
          ) {
            overlapWords.push(word);
          }
        }
      }
    }

    const formMap = new Map<string, number[]>();
    for (const occurrence of occurrences) {
      const indexes = formMap.get(occurrence.form);
      if (indexes) indexes.push(occurrence.writtenIndex);
      else formMap.set(occurrence.form, [occurrence.writtenIndex]);
    }
    const formCounts: AllusionFormCount[] = [...formMap.entries()]
      .map(([form, indexes]) => ({
        form,
        count: indexes.length,
        writtenIndexes: indexes,
      }))
      .sort(
        (a, b) =>
          b.count - a.count || a.writtenIndexes[0] - b.writtenIndexes[0],
      );

    readings.push({
      name: declared.name,
      catalogId: link?.id ?? null,
      forms: declared.formTexts,
      omittedFormCount: declared.omittedFormCount,
      associations: declared.associations,
      omittedAssociationCount: declared.omittedAssociationCount,
      present: occurrences.length > 0,
      count: occurrences.length,
      writtenIndexes: occurrences.map((occ) => occ.writtenIndex),
      formCounts: formCounts.slice(0, MAX_ALLUSION_FORMS_LISTED),
      occurrences: occurrences.slice(0, MAX_ALLUSION_OCCURRENCES_LISTED),
      omittedOccurrenceCount: Math.max(
        0,
        occurrences.length - MAX_ALLUSION_OCCURRENCES_LISTED,
      ),
      associationReadings,
      associationsNearCount: associationReadings.filter(
        (reading) => reading.nearOccurrenceCount > 0,
      ).length,
      associationsNeverNear: associationReadings
        .filter((reading) => reading.nearOccurrenceCount === 0)
        .map((reading) => reading.association),
      firstHalfAssociations,
      secondHalfAssociations,
      addedAssociations: secondHalfAssociations.filter(
        (association) => !firstHalfAssociations.includes(association),
      ),
      setAsideAssociations: firstHalfAssociations.filter(
        (association) => !secondHalfAssociations.includes(association),
      ),
      conventionalAssociations: link?.associations ?? [],
      associationOverlapWords: overlapWords,
    });
  }

  const undeclaredCandidateIds = candidates
    .map((reference) => reference.summary.id)
    .filter((id) => !declaredCandidateIds.includes(id));
  return {
    writtenLineCount: parsed.lines.length,
    stanzaCount: parsed.stanzaCount,
    wordCount: parsed.wordCount,
    contextWindowWords: window,
    declaredCount: readings.length,
    omittedDeclaredCount: parsed.omittedDeclaredCount,
    presentDeclaredCount: readings.filter((reading) => reading.present)
      .length,
    absentNames: readings
      .filter((reading) => !reading.present)
      .map((reading) => reading.name),
    candidateCount: candidates.length,
    declaredCandidateIds,
    undeclaredCandidateIds,
    undeclaredCandidateCount: undeclaredCandidateIds.length,
    declared: readings,
    notes: [...parsed.notes],
  };
}

export function analyzeDeclaredAllusions(
  input: AllusionDepthTextInput,
): DeclaredAllusionsResult {
  const parsed = parseInput(input);
  return declaredResult(parsed, buildReferences(parsed));
}

/* ------------------------------------------------------------------ */
/* 4. Development and placement                                        */
/* ------------------------------------------------------------------ */

export interface AllusionFramingStep {
  writtenIndex: number;
  contextKind: AllusionContextKind;
  cueIds: readonly AllusionCueId[];
  associationWords: readonly string[];
}

export type AllusionFramingChange =
  | "framed-then-bare"
  | "bare-then-framed"
  | "framing-held"
  | "single-appearance";

export interface AllusionDevelopment {
  id: string;
  name: string;
  domain: AllusionDomainId;
  count: number;
  writtenIndexes: readonly number[];
  gaps: readonly number[];
  gapStats: AllusionGapStats;
  longestAbsenceLines: number;
  returnsAfterAbsence: number;
  clusteredOccurrenceCount: number;
  thirds: readonly AllusionThirdCount[];
  firstWrittenIndex: number;
  lastWrittenIndex: number;
  firstPositionShare: number;
  lastPositionShare: number;
  spanLines: number;
  frameReference: boolean;
  stanzaCount: number;
  stanzaShare: number;
  coversEveryStanza: boolean;
  lineOpeningCount: number;
  lineClosingCount: number;
  contextKindSequence: readonly AllusionContextKind[];
  framingSteps: readonly AllusionFramingStep[];
  omittedFramingStepCount: number;
  firstContextKind: AllusionContextKind;
  lastContextKind: AllusionContextKind;
  framingChange: AllusionFramingChange;
  firstAssociationWords: readonly string[];
  lastAssociationWords: readonly string[];
  addedAssociationWords: readonly string[];
  setAsideAssociationWords: readonly string[];
  invertedWrittenIndexes: readonly number[];
  voices: readonly AllusionLabelCount[];
  omittedVoiceCount: number;
  sections: readonly AllusionLabelCount[];
  omittedSectionCount: number;
}

export interface AllusionDomainHalfCount {
  domain: AllusionDomainId;
  firstHalfCount: number;
  secondHalfCount: number;
  referenceIds: readonly string[];
}

export interface AllusionDevelopmentResult {
  writtenLineCount: number;
  stanzaCount: number;
  wordCount: number;
  candidateCount: number;
  references: readonly AllusionDevelopment[];
  omittedCandidateCount: number;
  domainHalves: readonly AllusionDomainHalfCount[];
  /** Domains standing only in the first half of the written lines. */
  firstHalfOnlyDomains: readonly AllusionDomainId[];
  secondHalfOnlyDomains: readonly AllusionDomainId[];
  notes: readonly string[];
}

function framingChangeOf(
  occurrences: readonly AllusionOccurrence[],
): AllusionFramingChange {
  if (occurrences.length < 2) return "single-appearance";
  const framed = (kind: AllusionContextKind) =>
    kind === "explicitly-framed" || kind === "inverted";
  const first = framed(occurrences[0].contextKind);
  const last = framed(occurrences[occurrences.length - 1].contextKind);
  if (first && !last) return "framed-then-bare";
  if (!first && last) return "bare-then-framed";
  return "framing-held";
}

function developmentResult(
  parsed: ParsedInput,
  references: readonly ReferenceInternal[],
): AllusionDevelopmentResult {
  const candidates = candidatesOf(references);
  const developments: AllusionDevelopment[] = candidates
    .slice(0, MAX_ALLUSION_CANDIDATES_LISTED)
    .map((reference) => {
      const occurrences = reference.occurrences;
      const writtenIndexes = occurrences.map((occ) => occ.writtenIndex);
      const gaps = gapsOf(writtenIndexes);
      const first = occurrences[0];
      const last = occurrences[occurrences.length - 1];
      const voices = labelCounts(occurrences.map((occ) => occ.voice));
      const sections = labelCounts(occurrences.map((occ) => occ.section));
      return {
        id: reference.summary.id,
        name: reference.summary.name,
        domain: reference.summary.domain,
        count: occurrences.length,
        writtenIndexes,
        gaps,
        gapStats: gapStats(gaps),
        longestAbsenceLines:
          gaps.length === 0 ? 0 : Math.max(...gaps.map((gap) => gap - 1)),
        returnsAfterAbsence: gaps.filter(
          (gap) => gap - 1 >= parsed.options.returnAbsenceLines,
        ).length,
        clusteredOccurrenceCount: gaps.filter((gap) => gap <= 1).length,
        thirds: thirdCounts(writtenIndexes, parsed.lines.length),
        firstWrittenIndex: first.writtenIndex,
        lastWrittenIndex: last.writtenIndex,
        firstPositionShare: positionShare(
          first.writtenIndex,
          parsed.lines.length,
        ),
        lastPositionShare: positionShare(
          last.writtenIndex,
          parsed.lines.length,
        ),
        spanLines: last.writtenIndex - first.writtenIndex + 1,
        frameReference:
          parsed.lines.length > 1 &&
          first.writtenIndex === 0 &&
          last.writtenIndex === parsed.lines.length - 1,
        stanzaCount: reference.stanzaSet.size,
        stanzaShare: share(reference.stanzaSet.size, parsed.stanzaCount),
        coversEveryStanza:
          parsed.stanzaCount > 0 &&
          reference.stanzaSet.size === parsed.stanzaCount,
        lineOpeningCount: occurrences.filter((occ) =>
          occ.cueIds.includes("line-opening"),
        ).length,
        lineClosingCount: occurrences.filter((occ) =>
          occ.cueIds.includes("line-closing"),
        ).length,
        contextKindSequence: occurrences.map((occ) => occ.contextKind),
        framingSteps: occurrences
          .slice(0, MAX_ALLUSION_OCCURRENCES_LISTED)
          .map((occ) => ({
            writtenIndex: occ.writtenIndex,
            contextKind: occ.contextKind,
            cueIds: occ.cueIds,
            associationWords: occ.associationWords,
          })),
        omittedFramingStepCount: Math.max(
          0,
          occurrences.length - MAX_ALLUSION_OCCURRENCES_LISTED,
        ),
        firstContextKind: first.contextKind,
        lastContextKind: last.contextKind,
        framingChange: framingChangeOf(occurrences),
        firstAssociationWords: first.associationWords,
        lastAssociationWords: last.associationWords,
        addedAssociationWords: last.associationWords.filter(
          (word) => !first.associationWords.includes(word),
        ),
        setAsideAssociationWords: first.associationWords.filter(
          (word) => !last.associationWords.includes(word),
        ),
        invertedWrittenIndexes: occurrences
          .filter((occ) => occ.contextKind === "inverted")
          .map((occ) => occ.writtenIndex),
        voices: voices.slice(0, MAX_ALLUSION_GROUPS_LISTED),
        omittedVoiceCount: Math.max(
          0,
          voices.length - MAX_ALLUSION_GROUPS_LISTED,
        ),
        sections: sections.slice(0, MAX_ALLUSION_GROUPS_LISTED),
        omittedSectionCount: Math.max(
          0,
          sections.length - MAX_ALLUSION_GROUPS_LISTED,
        ),
      };
    });

  const halfLine = Math.floor(parsed.lines.length / 2);
  const domainHalves: AllusionDomainHalfCount[] = [];
  for (const domainEntry of ALLUSION_DOMAINS) {
    const inDomain = candidates.filter(
      (reference) => reference.entry.domain === domainEntry.id,
    );
    if (inDomain.length === 0) continue;
    let firstHalfCount = 0;
    let secondHalfCount = 0;
    for (const reference of inDomain) {
      for (const occurrence of reference.occurrences) {
        if (occurrence.writtenIndex < halfLine) firstHalfCount++;
        else secondHalfCount++;
      }
    }
    domainHalves.push({
      domain: domainEntry.id,
      firstHalfCount,
      secondHalfCount,
      referenceIds: inDomain.map((reference) => reference.summary.id),
    });
  }

  return {
    writtenLineCount: parsed.lines.length,
    stanzaCount: parsed.stanzaCount,
    wordCount: parsed.wordCount,
    candidateCount: candidates.length,
    references: developments,
    omittedCandidateCount: Math.max(
      0,
      candidates.length - MAX_ALLUSION_CANDIDATES_LISTED,
    ),
    domainHalves,
    firstHalfOnlyDomains: domainHalves
      .filter((row) => row.firstHalfCount > 0 && row.secondHalfCount === 0)
      .map((row) => row.domain),
    secondHalfOnlyDomains: domainHalves
      .filter((row) => row.firstHalfCount === 0 && row.secondHalfCount > 0)
      .map((row) => row.domain),
    notes: [...parsed.notes],
  };
}

export function analyzeAllusionDevelopment(
  input: AllusionDepthTextInput,
): AllusionDevelopmentResult {
  const parsed = parseInput(input);
  return developmentResult(parsed, buildReferences(parsed));
}

/* ------------------------------------------------------------------ */
/* 5. Reference system                                                 */
/* ------------------------------------------------------------------ */

export interface AllusionPair {
  firstId: string;
  secondId: string;
  firstDomain: AllusionDomainId;
  secondDomain: AllusionDomainId;
  sameDomain: boolean;
  lineMeetingCount: number;
  sharedWrittenIndexes: readonly number[];
  stanzaMeetingCount: number;
  sharedStanzaIndexes: readonly number[];
  shareOfFirstLines: number;
  shareOfSecondLines: number;
}

export interface AllusionNeverMeetingPair {
  firstId: string;
  secondId: string;
  sameDomain: boolean;
}

export interface AllusionGroup {
  ids: readonly string[];
  size: number;
  lineCount: number;
  meetingPairCount: number;
}

export interface AllusionDomainMeeting {
  firstDomain: AllusionDomainId;
  secondDomain: AllusionDomainId;
  lineCount: number;
  sharedWrittenIndexes: readonly number[];
}

export interface AllusionCrowdedLine {
  writtenIndex: number;
  lineText: string;
  candidateIds: readonly string[];
  candidateCount: number;
}

export interface AllusionSystemResult {
  writtenLineCount: number;
  stanzaCount: number;
  wordCount: number;
  candidateCount: number;
  consideredCandidateCount: number;
  pairCount: number;
  meetingPairCount: number;
  pairs: readonly AllusionPair[];
  omittedPairCount: number;
  neverMeetingPairCount: number;
  neverMeetingPairs: readonly AllusionNeverMeetingPair[];
  omittedNeverMeetingPairCount: number;
  sameDomainMeetingPairCount: number;
  crossDomainMeetingPairCount: number;
  isolatedCandidateIds: readonly string[];
  groups: readonly AllusionGroup[];
  domainMeetings: readonly AllusionDomainMeeting[];
  domainMeetingCount: number;
  crowdedLine: AllusionCrowdedLine | null;
  notes: readonly string[];
}

interface SystemInternal {
  result: AllusionSystemResult;
  meetingPairs: readonly AllusionPair[];
}

function buildSystem(
  parsed: ParsedInput,
  references: readonly ReferenceInternal[],
): SystemInternal {
  const candidates = candidatesOf(references);
  const considered = candidates.slice(0, MAX_ALLUSION_NETWORK_CANDIDATES);
  const notes = [...parsed.notes];
  if (candidates.length > considered.length) {
    notes.push(
      `The system reading considers the first ${considered.length} of ${candidates.length} candidates in listing order; pairs, groups, and domain meetings describe the candidates considered, and the candidate count stays exact.`,
    );
  }

  const meetingPairs: AllusionPair[] = [];
  const neverMeetingPairs: AllusionNeverMeetingPair[] = [];
  for (let i = 0; i < considered.length; i++) {
    for (let j = i + 1; j < considered.length; j++) {
      const first = considered[i];
      const second = considered[j];
      const sharedWrittenIndexes = [...first.lineSet]
        .filter((lineIndex) => second.lineSet.has(lineIndex))
        .sort((a, b) => a - b);
      const sharedStanzaIndexes = [...first.stanzaSet]
        .filter((stanzaIndex) => second.stanzaSet.has(stanzaIndex))
        .sort((a, b) => a - b);
      const sameDomain = first.entry.domain === second.entry.domain;
      if (sharedWrittenIndexes.length === 0) {
        neverMeetingPairs.push({
          firstId: first.summary.id,
          secondId: second.summary.id,
          sameDomain,
        });
        continue;
      }
      meetingPairs.push({
        firstId: first.summary.id,
        secondId: second.summary.id,
        firstDomain: first.entry.domain,
        secondDomain: second.entry.domain,
        sameDomain,
        lineMeetingCount: sharedWrittenIndexes.length,
        sharedWrittenIndexes,
        stanzaMeetingCount: sharedStanzaIndexes.length,
        sharedStanzaIndexes,
        shareOfFirstLines: share(
          sharedWrittenIndexes.length,
          first.lineSet.size,
        ),
        shareOfSecondLines: share(
          sharedWrittenIndexes.length,
          second.lineSet.size,
        ),
      });
    }
  }
  meetingPairs.sort(
    (a, b) =>
      b.lineMeetingCount - a.lineMeetingCount ||
      a.sharedWrittenIndexes[0] - b.sharedWrittenIndexes[0] ||
      a.firstId.localeCompare(b.firstId) ||
      a.secondId.localeCompare(b.secondId),
  );

  const meetingIds = new Set<string>();
  for (const pair of meetingPairs) {
    meetingIds.add(pair.firstId);
    meetingIds.add(pair.secondId);
  }
  const isolatedCandidateIds = considered
    .map((reference) => reference.summary.id)
    .filter((id) => !meetingIds.has(id));

  // Linked groups under same-line meetings, in listing order.
  const parent = considered.map((_, index) => index);
  const find = (index: number): number => {
    let root = index;
    while (parent[root] !== root) root = parent[root];
    while (parent[index] !== root) {
      const next = parent[index];
      parent[index] = root;
      index = next;
    }
    return root;
  };
  const indexById = new Map(
    considered.map((reference, index) => [reference.summary.id, index]),
  );
  for (const pair of meetingPairs) {
    const firstIndex = indexById.get(pair.firstId);
    const secondIndex = indexById.get(pair.secondId);
    if (firstIndex === undefined || secondIndex === undefined) continue;
    const rootA = find(firstIndex);
    const rootB = find(secondIndex);
    if (rootA !== rootB) parent[rootB] = rootA;
  }
  const groupMembers = new Map<number, number[]>();
  considered.forEach((_, index) => {
    const root = find(index);
    const group = groupMembers.get(root);
    if (group) group.push(index);
    else groupMembers.set(root, [index]);
  });
  const groups: AllusionGroup[] = [...groupMembers.values()]
    .filter((members) => members.length > 1)
    .map((members) => {
      const ids = members.map((index) => considered[index].summary.id);
      const lineIndexes = new Set<number>();
      for (const index of members) {
        for (const lineIndex of considered[index].lineSet) {
          lineIndexes.add(lineIndex);
        }
      }
      return {
        ids,
        size: ids.length,
        lineCount: lineIndexes.size,
        meetingPairCount: meetingPairs.filter(
          (pair) => ids.includes(pair.firstId) && ids.includes(pair.secondId),
        ).length,
      };
    })
    .sort(
      (a, b) =>
        b.size - a.size || a.ids[0].localeCompare(b.ids[0]),
    );

  // Domain meetings at line grain over the candidates considered.
  const domainsByLine = new Map<number, Set<AllusionDomainId>>();
  for (const reference of considered) {
    for (const lineIndex of reference.lineSet) {
      const existing = domainsByLine.get(lineIndex);
      if (existing) existing.add(reference.entry.domain);
      else domainsByLine.set(lineIndex, new Set([reference.entry.domain]));
    }
  }
  const domainMeetingMap = new Map<string, number[]>();
  for (const [lineIndex, domains] of domainsByLine) {
    const ordered = ALLUSION_DOMAIN_IDS.filter((id) => domains.has(id));
    for (let i = 0; i < ordered.length; i++) {
      for (let j = i + 1; j < ordered.length; j++) {
        const key = `${ordered[i]}|${ordered[j]}`;
        const existing = domainMeetingMap.get(key);
        if (existing) existing.push(lineIndex);
        else domainMeetingMap.set(key, [lineIndex]);
      }
    }
  }
  const domainMeetings: AllusionDomainMeeting[] = [
    ...domainMeetingMap.entries(),
  ]
    .map(([key, lineIndexes]) => {
      const [firstDomain, secondDomain] = key.split("|") as [
        AllusionDomainId,
        AllusionDomainId,
      ];
      const sharedWrittenIndexes = [...lineIndexes].sort((a, b) => a - b);
      return {
        firstDomain,
        secondDomain,
        lineCount: sharedWrittenIndexes.length,
        sharedWrittenIndexes,
      };
    })
    .sort(
      (a, b) =>
        b.lineCount - a.lineCount ||
        a.sharedWrittenIndexes[0] - b.sharedWrittenIndexes[0] ||
        a.firstDomain.localeCompare(b.firstDomain),
    );

  // The most crowded written line, earliest where lines tie.
  const candidatesByLine = new Map<number, string[]>();
  for (const reference of considered) {
    for (const lineIndex of reference.lineSet) {
      const existing = candidatesByLine.get(lineIndex);
      if (existing) existing.push(reference.summary.id);
      else candidatesByLine.set(lineIndex, [reference.summary.id]);
    }
  }
  let crowdedLine: AllusionCrowdedLine | null = null;
  for (const line of parsed.lines) {
    const ids = candidatesByLine.get(line.writtenIndex) ?? [];
    if (ids.length === 0) continue;
    if (crowdedLine === null || ids.length > crowdedLine.candidateCount) {
      crowdedLine = {
        writtenIndex: line.writtenIndex,
        lineText: line.text,
        candidateIds: ids,
        candidateCount: ids.length,
      };
    }
  }

  const pairCount =
    considered.length < 2
      ? 0
      : (considered.length * (considered.length - 1)) / 2;
  return {
    meetingPairs,
    result: {
      writtenLineCount: parsed.lines.length,
      stanzaCount: parsed.stanzaCount,
      wordCount: parsed.wordCount,
      candidateCount: candidates.length,
      consideredCandidateCount: considered.length,
      pairCount,
      meetingPairCount: meetingPairs.length,
      pairs: meetingPairs.slice(0, MAX_ALLUSION_PAIRS_LISTED),
      omittedPairCount: Math.max(
        0,
        meetingPairs.length - MAX_ALLUSION_PAIRS_LISTED,
      ),
      neverMeetingPairCount: neverMeetingPairs.length,
      neverMeetingPairs: neverMeetingPairs.slice(
        0,
        MAX_ALLUSION_PAIRS_LISTED,
      ),
      omittedNeverMeetingPairCount: Math.max(
        0,
        neverMeetingPairs.length - MAX_ALLUSION_PAIRS_LISTED,
      ),
      sameDomainMeetingPairCount: meetingPairs.filter(
        (pair) => pair.sameDomain,
      ).length,
      crossDomainMeetingPairCount: meetingPairs.filter(
        (pair) => !pair.sameDomain,
      ).length,
      isolatedCandidateIds,
      groups,
      domainMeetings,
      domainMeetingCount: domainMeetings.length,
      crowdedLine,
      notes,
    },
  };
}

export function analyzeAllusionSystem(
  input: AllusionDepthTextInput,
): AllusionSystemResult {
  const parsed = parseInput(input);
  return buildSystem(parsed, buildReferences(parsed)).result;
}

/* ------------------------------------------------------------------ */
/* 6. Named shapes                                                     */
/* ------------------------------------------------------------------ */

export type AllusionShapeId =
  | "single-nod"
  | "sustained-reference"
  | "framed-then-bare-reference"
  | "bare-returning-reference"
  | "inverted-allusion"
  | "crowded-field"
  | "cross-domain-meeting"
  | "same-domain-cluster"
  | "late-arriving-reference"
  | "frame-reference"
  | "declared-reference-absent"
  | "candidate-nobody-declared";

export interface AllusionShapeDefinition {
  id: AllusionShapeId;
  name: string;
  /** The practice this shape comes from. Always present. */
  tradition: string;
  /** The exact operational test, in plain language. */
  definition: string;
  /** Where that sight runs out. */
  limits: string;
  provenance: Provenance;
}

function shapeDefinition(
  partial: Omit<AllusionShapeDefinition, "provenance">,
): AllusionShapeDefinition {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const ALLUSION_SHAPES: readonly AllusionShapeDefinition[] = [
  shapeDefinition({
    id: "single-nod",
    name: "Single nod",
    tradition:
      "the single allusion: one borrowed name in an otherwise self-contained piece, carrying its whole story in a word or two",
    definition:
      "Exactly one candidate stands in the piece, and it appears exactly once.",
    limits:
      "Possible mentions may stand beside the nod, and references the catalog does not know take part in no shape until added. A single nod can be the loudest line in a piece or a passing name; the test records its singularity, not its weight.",
  }),
  shapeDefinition({
    id: "sustained-reference",
    name: "Sustained reference",
    tradition:
      "the sustained allusion: one borrowed story the writing keeps returning to until the piece and the source read against each other throughout",
    definition:
      "A candidate appears at least three times.",
    limits:
      "Return is counted at the catalogued forms; the same story borrowed under other names returns invisibly until those forms are added or declared.",
  }),
  shapeDefinition({
    id: "framed-then-bare-reference",
    name: "Framed-then-bare reference",
    tradition:
      "the taught allusion: explained or compared the first time, trusted as a bare name later, as if the piece has taught its reader the borrowing",
    definition:
      "A candidate appears at least twice, its first occurrence reads as explicitly framed or inverted, and its last occurrence reads as association-company or plain-named.",
    limits:
      "Framing is the observable pointing in the stated window. A bare last appearance can be a refrain, a title echo, or a character's shorthand rather than trust in the reader; the framing steps show every appearance between.",
  }),
  shapeDefinition({
    id: "bare-returning-reference",
    name: "Bare returning reference",
    tradition:
      "the trusted allusion: a name that returns and returns and is never framed, explained, or compared, so the borrowing accumulates without a stated point",
    definition:
      "A candidate appears at least three times, and every occurrence reads as plain-named.",
    limits:
      "Bare in this test is the absence of markers and association words in the stated window; placement, repetition, and the company of other references can still point hard, and the contexts reading shows them.",
  }),
  shapeDefinition({
    id: "inverted-allusion",
    name: "Inverted allusion",
    tradition:
      "the refused borrowing: \"no hero\", \"unlike the prodigal\" — a story invoked so the piece can decline its terms",
    definition:
      "At least one candidate occurrence carries a negation or \"unlike\" in the few words before it.",
    limits:
      "Negation can govern a neighbouring word rather than the reference, and a refusal can be a character's rather than the piece's; the negation words stand beside each inverted occurrence.",
  }),
  shapeDefinition({
    id: "crowded-field",
    name: "Crowded field",
    tradition:
      "the crowded field of borrowings: many stories at once, a catalogue of references rather than a single nod",
    definition:
      "At least four candidates stand in the piece, drawn from at least three domains.",
    limits:
      "A crowded field can be a setting's necessary names — the museum passage names the museum pieces — as readily as a deliberate web; the inventory and system readings show the spread.",
  }),
  shapeDefinition({
    id: "cross-domain-meeting",
    name: "Cross-domain meeting",
    tradition:
      "borrowings set against each other across traditions: the myth beside the battle, the parable beside the fairy tale, in one line",
    definition:
      "At least one pair of candidates from different domains stands together in at least one written line.",
    limits:
      "Sharing a line is co-presence, not argument: a catalogue line can gather references that never touch in the story, and domains are the catalog's shelving.",
  }),
  shapeDefinition({
    id: "same-domain-cluster",
    name: "Same-domain cluster",
    tradition:
      "the single-shelf piece: borrowings drawn again and again from one tradition until that tradition becomes the piece's second language",
    definition:
      "At least three candidates stand in the piece from one domain.",
    limits:
      "A cluster can be a subject's necessary names as readily as a chosen shelf. References carried by several traditions stand in the one domain their entry states.",
  }),
  shapeDefinition({
    id: "late-arriving-reference",
    name: "Late-arriving reference",
    tradition:
      "the withheld allusion: the borrowed story held back until the final movement, where it re-reads everything before it",
    definition:
      "Across at least three written lines, a candidate's first occurrence stands in the final third of the written lines.",
    limits:
      "Thirds count written lines as laid out. A story present earlier under another name, or pictured without being named, arrives late here however early it arrived in the writing.",
  }),
  shapeDefinition({
    id: "frame-reference",
    name: "Frame reference",
    tradition:
      "frame tale and ring composition: the borrowed name that opens the piece is there to close it, changed by everything between",
    definition:
      "Across at least three written lines, a candidate stands in both the first written line and the last.",
    limits:
      "Standing in the first and last lines is a position, not a promise that the ending answers the opening; what the return does there is the writer's and reader's reading.",
  }),
  shapeDefinition({
    id: "declared-reference-absent",
    name: "Declared reference absent",
    tradition:
      "the reference on the writer's list that the draft has not yet taken up — or has let go",
    definition:
      "At least one declared allusion's stated forms never appear in the written lines.",
    limits:
      "The declaration is read at its stated wording; the reference may be present under another name, which declaring that form would show.",
  }),
  shapeDefinition({
    id: "candidate-nobody-declared",
    name: "Candidate nobody declared",
    tradition:
      "the unlisted borrowing: a reference the page keeps making that the writer's own list does not name",
    definition:
      "At least one allusion is declared, and at least one candidate is linked from no declaration.",
    limits:
      "An undeclared candidate can be a borrowing the writer has not listed yet, or a name doing ordinary work; the declared reading names each one beside the declarations.",
  }),
];

export const ALLUSION_SHAPE_IDS: readonly AllusionShapeId[] =
  ALLUSION_SHAPES.map((shape) => shape.id);

export function getAllusionShape(id: string): AllusionShapeDefinition | null {
  return ALLUSION_SHAPES.find((shape) => shape.id === id) ?? null;
}

export interface AllusionShapeMatch {
  id: AllusionShapeId;
  name: string;
  /** The counts and positions that meet the stated test. */
  evidence: string;
  /** Reference ids involved, where the shape names them. */
  allusionIds: readonly string[];
  /** Written indexes involved, where the shape names them. */
  writtenIndexes: readonly number[];
}

export interface AllusionShapesResult {
  writtenLineCount: number;
  stanzaCount: number;
  wordCount: number;
  candidateCount: number;
  matches: readonly AllusionShapeMatch[];
  matchedShapeIds: readonly AllusionShapeId[];
  notes: readonly string[];
}

function shapesResult(
  parsed: ParsedInput,
  references: readonly ReferenceInternal[],
  system: SystemInternal,
  declared: DeclaredAllusionsResult,
): AllusionShapesResult {
  const candidates = candidatesOf(references);
  const matches: AllusionShapeMatch[] = [];
  const add = (
    id: AllusionShapeId,
    evidence: string,
    allusionIds: readonly string[],
    writtenIndexes: readonly number[],
  ) => {
    const definition = getAllusionShape(id);
    matches.push({
      id,
      name: definition?.name ?? id,
      evidence,
      allusionIds,
      writtenIndexes,
    });
  };
  const idsOf = (rows: readonly ReferenceInternal[]) =>
    rows.map((reference) => reference.summary.id);
  const linesOf = (rows: readonly ReferenceInternal[]) =>
    distinctInOrder(
      rows.flatMap((reference) =>
        reference.occurrences.map((occ) => String(occ.writtenIndex)),
      ),
    )
      .map(Number)
      .sort((a, b) => a - b);

  if (candidates.length === 1 && candidates[0].summary.count === 1) {
    add(
      "single-nod",
      `One candidate, "${candidates[0].summary.id}", appears once, at written line ${candidates[0].summary.firstWrittenIndex + 1}.`,
      idsOf(candidates),
      linesOf(candidates),
    );
  }

  const sustained = candidates.filter(
    (reference) => reference.summary.count >= 3,
  );
  if (sustained.length > 0) {
    add(
      "sustained-reference",
      `${sustained.map((r) => `"${r.summary.id}" (${r.summary.count} appearances)`).join(", ")} ${sustained.length === 1 ? "appears" : "appear"} at least three times.`,
      idsOf(sustained),
      linesOf(sustained),
    );
  }

  const framedThenBare = candidates.filter(
    (reference) =>
      framingChangeOf(reference.occurrences) === "framed-then-bare",
  );
  if (framedThenBare.length > 0) {
    add(
      "framed-then-bare-reference",
      `${framedThenBare.map((r) => `"${r.summary.id}" (first ${r.occurrences[0].contextKind} at written line ${r.summary.firstWrittenIndex + 1}, last ${r.occurrences[r.occurrences.length - 1].contextKind} at written line ${r.summary.lastWrittenIndex + 1})`).join(", ")} ${framedThenBare.length === 1 ? "is" : "are"} framed first and bare last.`,
      idsOf(framedThenBare),
      linesOf(framedThenBare),
    );
  }

  const bareReturning = candidates.filter(
    (reference) =>
      reference.summary.count >= 3 &&
      reference.occurrences.every(
        (occ) => occ.contextKind === "plain-named",
      ),
  );
  if (bareReturning.length > 0) {
    add(
      "bare-returning-reference",
      `${bareReturning.map((r) => `"${r.summary.id}" (${r.summary.count} appearances, every one plain-named)`).join(", ")}.`,
      idsOf(bareReturning),
      linesOf(bareReturning),
    );
  }

  const inverted = candidates.filter(
    (reference) => reference.summary.invertedCount > 0,
  );
  if (inverted.length > 0) {
    add(
      "inverted-allusion",
      `${inverted.map((r) => `"${r.summary.id}" (${r.summary.invertedCount} inverted ${plural(r.summary.invertedCount, "appearance")})`).join(", ")}.`,
      idsOf(inverted),
      distinctInOrder(
        inverted.flatMap((reference) =>
          reference.occurrences
            .filter((occ) => occ.contextKind === "inverted")
            .map((occ) => String(occ.writtenIndex)),
        ),
      )
        .map(Number)
        .sort((a, b) => a - b),
    );
  }

  const candidateDomains = distinctInOrder(
    candidates.map((reference) => reference.entry.domain),
  );
  if (candidates.length >= 4 && candidateDomains.length >= 3) {
    add(
      "crowded-field",
      `${candidates.length} candidates stand across ${candidateDomains.length} domains (${candidateDomains.join(", ")}).`,
      idsOf(candidates),
      linesOf(candidates),
    );
  }

  const crossDomainPairs = system.meetingPairs.filter(
    (pair) => !pair.sameDomain,
  );
  if (crossDomainPairs.length > 0) {
    add(
      "cross-domain-meeting",
      `${crossDomainPairs.map((pair) => `"${pair.firstId}" (${pair.firstDomain}) and "${pair.secondId}" (${pair.secondDomain}) share ${pair.lineMeetingCount} written ${plural(pair.lineMeetingCount, "line")}`).join("; ")}.`,
      distinctInOrder(
        crossDomainPairs.flatMap((pair) => [pair.firstId, pair.secondId]),
      ),
      distinctInOrder(
        crossDomainPairs.flatMap((pair) =>
          pair.sharedWrittenIndexes.map(String),
        ),
      )
        .map(Number)
        .sort((a, b) => a - b),
    );
  }

  const clusterDomains = ALLUSION_DOMAIN_IDS.map((domainId) => ({
    domainId,
    rows: candidates.filter(
      (reference) => reference.entry.domain === domainId,
    ),
  })).filter((row) => row.rows.length >= 3);
  if (clusterDomains.length > 0) {
    add(
      "same-domain-cluster",
      `${clusterDomains.map((row) => `${row.rows.length} candidates from ${row.domainId} (${idsOf(row.rows).join(", ")})`).join("; ")}.`,
      distinctInOrder(
        clusterDomains.flatMap((row) => idsOf(row.rows)),
      ),
      linesOf(clusterDomains.flatMap((row) => row.rows)),
    );
  }

  if (parsed.lines.length >= 3) {
    const late = candidates.filter(
      (reference) =>
        thirdOf(reference.summary.firstWrittenIndex, parsed.lines.length) ===
        "end",
    );
    if (late.length > 0) {
      add(
        "late-arriving-reference",
        `${late.map((r) => `"${r.summary.id}" first appears at written line ${r.summary.firstWrittenIndex + 1} of ${parsed.lines.length}`).join(", ")}, in the final third.`,
        idsOf(late),
        late.map((reference) => reference.summary.firstWrittenIndex),
      );
    }
    const frame = candidates.filter(
      (reference) =>
        reference.summary.firstWrittenIndex === 0 &&
        reference.summary.lastWrittenIndex === parsed.lines.length - 1,
    );
    if (frame.length > 0) {
      add(
        "frame-reference",
        `${frame.map((r) => `"${r.summary.id}"`).join(", ")} ${frame.length === 1 ? "stands" : "stand"} in both the first written line and the last (written line ${parsed.lines.length}).`,
        idsOf(frame),
        [0, parsed.lines.length - 1],
      );
    }
  }

  if (declared.absentNames.length > 0) {
    add(
      "declared-reference-absent",
      `Declared and absent at their stated wording: ${declared.absentNames.join(", ")}.`,
      [],
      [],
    );
  }

  if (
    declared.declaredCount > 0 &&
    declared.undeclaredCandidateCount > 0
  ) {
    add(
      "candidate-nobody-declared",
      `${declared.undeclaredCandidateCount} candidate ${plural(declared.undeclaredCandidateCount, "reference")} ${declared.undeclaredCandidateCount === 1 ? "is" : "are"} linked from no declaration: ${declared.undeclaredCandidateIds.join(", ")}.`,
      declared.undeclaredCandidateIds,
      linesOf(
        candidates.filter((reference) =>
          declared.undeclaredCandidateIds.includes(reference.summary.id),
        ),
      ),
    );
  }

  // Matches stand in shape catalog order, whatever order the
  // tests above ran in.
  const ordered = ALLUSION_SHAPE_IDS.flatMap((id) =>
    matches.filter((match) => match.id === id),
  );
  return {
    writtenLineCount: parsed.lines.length,
    stanzaCount: parsed.stanzaCount,
    wordCount: parsed.wordCount,
    candidateCount: candidates.length,
    matches: ordered,
    matchedShapeIds: ordered.map((match) => match.id),
    notes: [...parsed.notes],
  };
}

export function analyzeAllusionShapes(
  input: AllusionDepthTextInput,
): AllusionShapesResult {
  const parsed = parseInput(input);
  const references = buildReferences(parsed);
  return shapesResult(
    parsed,
    references,
    buildSystem(parsed, references),
    declaredResult(parsed, references),
  );
}

/* ------------------------------------------------------------------ */
/* Aggregate                                                           */
/* ------------------------------------------------------------------ */

export interface AllusionDepthAnalysis {
  version: string;
  inventory: AllusionInventoryResult;
  contexts: AllusionContextsResult;
  declared: DeclaredAllusionsResult;
  development: AllusionDevelopmentResult;
  system: AllusionSystemResult;
  shapes: AllusionShapesResult;
  /** Descriptive summary lines; contains no grade language. */
  summary: readonly string[];
  assumptions: readonly string[];
  notes: readonly string[];
}

const ASSUMPTIONS: readonly string[] = [
  "A candidate is a name or phrase from an authored catalog (or one the writer adds) standing on the page — a distinctive reference on a single appearance, a shared word with return, framing, or capitalization beside it. It is not proof of allusive intent: a harbour town can write \"the atlas\" meaning the book of maps, and a borrowing carried by paraphrase, picture, or a name the catalog does not know stands invisibly here.",
  "Catalogued associations and counter-readings are authored starting points from the traditions that carried each story, not a fixed meaning and not a promise that any reader knows the reference: Icarus can be borrowed for the climb alone. The writer's declared associations are kept visibly separate from the catalog's, and only the declaration says what a borrowing is for here.",
  "Form matching gathers inflections by shared candidate bases, so \"sirens\" reads with \"siren\" and \"phoenixes\" with \"phoenix\"; exact forms stand beside every reference so the gathering can be re-read. Writer-added and declared multi-word forms match their exact normalized wording inside a line and never cross a line break.",
  "Company is the words within the stated window of an occurrence inside its own line — source, comparison, epithet, explanation, and identification markers, and association words from the reference's own entry, found there. Cues describe observable framing, not whether a reader catches the nod: a bare name can be the loudest reference in a piece for the audience it was written for.",
  "Gaps, absences, thirds, meetings, and domains count written lines and stanzas as laid out or as supplied. None of these figures measures time, scenes, importance, or what a borrowing means. Tables follow occurrence count then first appearance, or first appearance alone, and listing order is an ordering for reading, not a ranking of worth.",
];

/** All six readings over one shared parse of the input. */
export function analyzeAllusionDepth(
  input: AllusionDepthTextInput,
): AllusionDepthAnalysis {
  const parsed = parseInput(input);
  const references = buildReferences(parsed);
  const candidates = candidatesOf(references);
  const system = buildSystem(parsed, references);
  const declared = declaredResult(parsed, references);

  const inventory = inventoryResult(parsed, references);
  const contexts = contextsResult(parsed, references);
  const development = developmentResult(parsed, references);
  const shapes = shapesResult(parsed, references, system, declared);

  const summary: string[] = [];
  if (parsed.lines.length === 0) {
    summary.push(
      "No written lines yet. Reference inventory, signal and framing, declared allusions, development, system, and named shapes will appear as lines arrive.",
    );
  } else {
    summary.push(
      `${parsed.lines.length} written ${plural(parsed.lines.length, "line")} in ${parsed.stanzaCount} ${plural(parsed.stanzaCount, "stanza")}, ${parsed.wordCount} ${plural(parsed.wordCount, "word")}; ${inventory.presentCount} catalogued ${plural(inventory.presentCount, "reference")} present across ${inventory.referenceOccurrenceCount} occurrences, ${inventory.candidateCount} of them ${inventory.candidateCount === 1 ? "a candidate" : "candidates"} standing in ${inventory.linesWithCandidate} of ${parsed.lines.length} written lines${inventory.possibleCount > 0 ? `, with ${inventory.possibleCount} shared ${plural(inventory.possibleCount, "word")} standing as possible ${plural(inventory.possibleCount, "mention")} only` : ""}.`,
    );
    if (candidates.length > 0) {
      const first = candidates[0];
      summary.push(
        `The most-returned reference, "${first.entry.id}", is written ${first.summary.count} ${plural(first.summary.count, "time")} at written lines ${first.summary.writtenIndexes.map((i) => i + 1).join(", ")}${first.summary.framedCount > 0 ? `, explicitly framed ${first.summary.framedCount} ${plural(first.summary.framedCount, "time")}` : ", never explicitly framed"}.`,
      );
    }
    if (contexts.candidateOccurrenceCount > 0) {
      summary.push(
        `Candidate occurrences read ${contexts.invertedCount} inverted, ${contexts.framedCount} explicitly framed, ${contexts.associationCompanyCount} in association company, and ${contexts.plainCount} plain-named.`,
      );
    }
    const framedThenBare = development.references.find(
      (row) => row.framingChange === "framed-then-bare",
    );
    if (framedThenBare) {
      summary.push(
        `"${framedThenBare.id}" is framed at its first appearance (written line ${framedThenBare.firstWrittenIndex + 1}) and bare at its last (written line ${framedThenBare.lastWrittenIndex + 1}).`,
      );
    }
    if (system.result.crowdedLine && system.result.crowdedLine.candidateCount > 1) {
      summary.push(
        `The most crowded written line is line ${system.result.crowdedLine.writtenIndex + 1}, holding ${system.result.crowdedLine.candidateCount} candidates (${system.result.crowdedLine.candidateIds.join(", ")}).`,
      );
    }
    if (declared.declaredCount > 0) {
      summary.push(
        `${declared.declaredCount} declared ${plural(declared.declaredCount, "allusion")} read against the page${declared.absentNames.length > 0 ? `; absent at their stated wording: ${declared.absentNames.join(", ")}` : ""}; ${declared.undeclaredCandidateCount} candidate ${plural(declared.undeclaredCandidateCount, "reference")} ${declared.undeclaredCandidateCount === 1 ? "is" : "are"} named by no declaration.`,
      );
    }
    if (shapes.matches.length > 0) {
      summary.push(
        `Named allusion shapes matched: ${shapes.matches.map((match) => match.name.toLowerCase()).join(", ")}. Each match describes architecture, not meaning.`,
      );
    }
    summary.push(
      "Counts say where a name stands and what stands near it; whether a reader catches the nod depends on the reader, and is not measured here.",
    );
  }

  const notes = [
    ...new Set([
      ...inventory.notes,
      ...contexts.notes,
      ...declared.notes,
      ...development.notes,
      ...system.result.notes,
      ...shapes.notes,
    ]),
  ];

  return {
    version: ALLUSION_DEPTH_VERSION,
    inventory,
    contexts,
    declared,
    development,
    system: system.result,
    shapes,
    summary,
    assumptions: ASSUMPTIONS,
    notes,
  };
}
