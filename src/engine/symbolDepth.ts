// Symbol depth analyzer (wave 22, lane 2; concrete things that
// stand for more than themselves, and how the page charges them —
// descriptive readings in the engine's §4.0 spirit).
//
// Neighbouring modules already read nearby ground, and this one
// is careful not to re-read it:
//   - engine/motifDepth.ts reads return itself: any content word
//     that comes back often enough, image or not. A symbol here
//     starts from the other end — a concrete thing with a
//     conventional charge (a dove, a key, a mirror, ash) or one
//     the writer declares — and asks what company charges it,
//     what state it is found in each time, and what it stands
//     against. A returning trade word with no charge is a motif
//     question; a single glossed key ("the key meant freedom")
//     is a symbol question even though it never returns.
//   - engine/metaphorDepth.ts reads constructions that set one
//     thing in terms of another (copular frames, similes, "of"
//     phrases) and the image fields behind them. A symbol needs
//     no construction: it can stand in a plain sentence and still
//     carry its charge, which is why this module reads contexts,
//     states, and oppositions rather than frames.
//   - engine/imageryDepth.ts reads how imagery is spread and
//     grounded — density, concrete/abstract balance, detail.
//     Here the unit is the individual charged thing and its
//     career through the piece, not the density of pictured
//     words around it.
//   - story/themeDepth.ts records ideas the writer declares and
//     tags section by section, one mode of which is "symbolized".
//     It never infers presence from words. This module works at
//     word level on the page itself: which symbol things are
//     written, where, and beside what — and, when the writer
//     declares what a symbol stands for, whether those meaning
//     words ever actually stand near it.
// This module asks the symbol questions those leave open, over
// lines that may carry a voice label, a section, and a stanza
// position:
//   - symbol inventory: which conventional symbol things the
//     page carries at all, which of them return or arrive
//     explicitly glossed (the candidates), which appear once
//     and plainly, the families they come from, and the
//     conventional associations and counter-readings each one
//     brings with it — stated as authored starting points, with
//     the writer's own symbols added and any entry removable;
//   - charged contexts: every candidate occurrence read for
//     observable cues — an explicit gloss ("stood for", "meant",
//     "a symbol of"), abstract words in its company, state words
//     (broken, buried, opened, kept), negation, direct address,
//     possessive company, capitalization, line position,
//     repetition in the line, a question line — and gathered as
//     explicitly glossed, charged-company, or plain-company
//     occurrences, with the cues named beside each one;
//   - declared meanings: symbols the writer declares with what
//     they stand for, read against the page — where the declared
//     forms actually appear, which meaning words ever stand near
//     them, which meanings never come near, which declared
//     symbols are absent at their stated wording, which
//     candidates nobody declared, and where the writer's
//     meanings overlap the conventional associations or part
//     from them;
//   - symbol development and placement: the state a symbol is
//     found in at each appearance and how that changes from its
//     earliest state to its latest, the abstract company it
//     keeps early and late, gaps and absences, thirds, stanza
//     coverage, frame positions, and which voices and sections
//     carry it;
//   - symbol system: which candidates meet inside a line or a
//     stanza and which never meet, the authored opposition pairs
//     (light/shadow, seed/ash, crown/chain, dove/crow) present
//     in the piece and whether the opposed things ever stand in
//     one line together, isolated symbols, linked groups, and
//     which symbol families meet;
//   - named shapes: exact operational matches for symbol
//     architectures — a single sustained symbol, a frame symbol,
//     a glossed symbol, an unglossed returning symbol, a
//     transforming symbol, an opposed pair, meeting opposites, a
//     crowded symbol field, a late-arriving symbol, a lone
//     appearance, a declared symbol absent, a candidate nobody
//     declared — every match listed, none declared the piece's
//     meaning.
//
// Descriptive, not a grade: there is deliberately no score, rank,
// severity, or error field anywhere in this module. A piece built
// on one key, a piece crowded with doves and crowns, a symbol
// glossed outright in its first line, and a symbol that returns
// five times and is never explained are each described as what
// they are; all of those shapes have long traditions behind
// them. Counts say where a thing stands and what stands near it;
// they say nothing about what it means, which is the writer's
// and the reader's work, not a count's.
//
// Honesty rules, same as the rest of the engine: a conventional
// association is an authored starting point drawn from some
// traditions, not a universal dictionary — a dove does not carry
// peace into every piece, a writer may load any of these things
// with a private meaning, and the declared-meaning reading keeps
// the writer's stated meanings visibly separate from the
// catalog's. A candidate is a concrete thing returning or
// arriving glossed, not proof of symbolic intent: a locksmith's
// manual returns "key" the same way on the page. Cues are
// observable company inside a stated window, not a verdict that
// an occurrence is symbolic or literal — a broken key can be
// only a broken key, and a plain-company occurrence can carry
// the whole piece. Form matching gathers inflections by shared
// candidate bases, so "leaves" reads with "leaf" and the verb
// "dove" reads with the bird; the exact forms stand beside every
// symbol so the gathering can be re-read. Unlabelled lines are
// never assigned a guessed voice or section, and tables follow
// occurrence count then first appearance, or first appearance
// alone, never worth.
//
// Pure functions only: no storage, no DOM, no clock, no randomness.

import { ABSTRACT_TENOR_WORDS } from "./metaphorDepth";
import {
  isMotifStopWord,
  motifWordBases,
  normalizeMotifWord,
  normalizeMotifWords,
} from "./motifDepth";
import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

export const SYMBOL_DEPTH_VERSION = "symbol-depth-1";

/** Written lines read in one piece; more are counted and named. */
export const MAX_SYMBOL_LINES = 20_000;
/** Word tokens read in one piece; more are counted and named. */
export const MAX_SYMBOL_WORDS = 200_000;
/** Present symbols listed; the present count stays exact. */
export const MAX_SYMBOLS_LISTED = 24;
/** Candidates listed per reading; the candidate count stays exact. */
export const MAX_SYMBOL_CANDIDATES_LISTED = 24;
/** Occurrences listed per symbol; the occurrence count stays exact. */
export const MAX_SYMBOL_OCCURRENCES_LISTED = 24;
/** Exact forms listed per symbol; the form count stays exact. */
export const MAX_SYMBOL_FORMS_LISTED = 12;
/** Co-occurring pairs listed; the pair count stays exact. */
export const MAX_SYMBOL_PAIRS_LISTED = 24;
/**
 * Candidates considered for the system reading, in listing
 * order. Past the cap, pairs and groups describe the candidates
 * considered and the reading says so.
 */
export const MAX_SYMBOL_NETWORK_CANDIDATES = 64;
/** Voice/section rows listed per symbol; the row count stays exact. */
export const MAX_SYMBOL_GROUPS_LISTED = 128;
/** Writer-added symbols read; more are counted and named. */
export const MAX_ADDITIONAL_SYMBOLS = 64;
/** Declared symbols read; more are counted and named. */
export const MAX_DECLARED_SYMBOLS = 64;
/** Forms read per declared or writer-added symbol. */
export const MAX_SYMBOL_FORMS_PER_ENTRY = 24;
/** Meanings read per declared symbol; more are counted and named. */
export const MAX_DECLARED_MEANINGS = 12;
/** Associations kept per writer-added symbol. */
export const MAX_SYMBOL_ASSOCIATIONS = 12;
/** Default appearances a symbol needs to read as returning. */
export const DEFAULT_MIN_SYMBOL_OCCURRENCES = 2;
/** Default neighbouring words read as an occurrence's company. */
export const DEFAULT_SYMBOL_CONTEXT_WINDOW = 4;
/**
 * Absence, in written lines with no occurrence, after which a
 * return reads as a return after absence.
 */
export const DEFAULT_SYMBOL_RETURN_ABSENCE_LINES = 3;

/* ------------------------------------------------------------------ */
/* Feature catalog                                                     */
/* ------------------------------------------------------------------ */

export type SymbolDepthFeatureId =
  | "symbol-inventory"
  | "charged-contexts"
  | "declared-meanings"
  | "development-and-placement"
  | "symbol-system"
  | "named-shapes";

export interface SymbolDepthFeature {
  id: SymbolDepthFeatureId;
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
  version: SYMBOL_DEPTH_VERSION,
  note: "Original authored descriptions of standard symbol shapes; no verse, song, examples, or wording copied from any text.",
};

function feature(
  partial: Omit<SymbolDepthFeature, "provenance">,
): SymbolDepthFeature {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const SYMBOL_DEPTH_FEATURES: readonly SymbolDepthFeature[] = [
  feature({
    id: "symbol-inventory",
    name: "Symbol inventory (the charged things present)",
    tradition:
      "the symbol systems of lyric, narrative, and song: concrete things — dove, key, mirror, ash — that arrive already carrying associations from the traditions that used them before",
    definition:
      "Which conventional symbol things the written lines carry at all, which return the stated number of times or arrive explicitly glossed (the candidates), which appear once in plain company, the families the present symbols come from, and the authored associations and counter-readings each present symbol brings.",
    detection:
      "An authored catalog of symbol things is matched against the lines by form family, so \"keys\", \"ashes\", and \"leaves\" gather with \"key\", \"ash\", and \"leaf\", with exact forms kept beside each symbol. Writer-added symbols join the catalog for the reading, longest wording first where forms overlap, and any catalog entry can be excluded by id, name, or form. A single appearance with an explicit gloss in its company reads as a candidate beside the returning ones, and is named as glossed rather than returning.",
    limits:
      "The catalog is a starting vocabulary, not a dictionary of everything that can carry charge: a trade's tools, a neighbourhood's landmarks, and a family's private objects are invisible until the writer adds them. Associations are stated from some traditions and bind no piece — the same dove can be loaded against its conventional reading, and only the writer's declared meanings say what a symbol stands for here.",
    example: "key five times, river and seed three, a single chain",
  }),
  feature({
    id: "charged-contexts",
    name: "Charged contexts (how an occurrence is framed)",
    tradition:
      "the charged and the plain appearance: the same thing written once as furniture and once as the point of the line, told apart by what the writing puts around it",
    definition:
      "Each candidate occurrence read for observable cues — explicit gloss, abstract company, state company, negation, direct address, possessive company, capitalization, line position, repetition in the line, a question line — and gathered as explicitly glossed, charged-company, or plain-company, with cue counts across the piece.",
    detection:
      "Company is read inside the stated window of neighbouring words in the occurrence's own line: gloss markers (\"stood for\", \"meant\", \"a symbol of\"), abstract words from an authored list the writer can extend, and state words (broken, buried, opened, kept) from authored state groups. Negation and possessive company are read in the few words before the occurrence; capitalization, line position, repetition, and the question mark are read from the line as written.",
    limits:
      "Cues describe framing, not meaning: a gloss can be a character's mistaken reading, abstract company can be accident, and the plainest occurrence in the piece can be the one carrying it. The window is words, not syntax — a state word belonging to the neighbouring thing counts the same as one belonging to the symbol, and the cue list beside each occurrence keeps that visible.",
    example: "\"the key meant freedom\" beside \"the key under the stair\"",
  }),
  feature({
    id: "declared-meanings",
    name: "Declared meanings (what the writer says it stands for)",
    tradition:
      "the writer's own symbol list, kept beside the page: this thing stands for that, stated in the writer's words and then read against where the writing actually puts it",
    definition:
      "Symbols the writer declares by name, forms, and meanings, read against the written lines — where each declared form appears, which meaning words ever stand near an occurrence, which meanings never come near, which declared symbols are absent at their stated wording, which candidates no declaration names, and where declared meanings overlap the conventional associations.",
    detection:
      "Declared forms match as normalized word sequences inside a line, longest form first where forms overlap. A meaning stands near an occurrence when its wording appears within the stated window of the occurrence in the same line; meaning wordings are also counted across all lines, so a meaning that lives elsewhere in the piece is told apart from one that never appears. Overlap with the catalog is shared content words between the declared meanings and the authored associations of the linked catalog symbol.",
    limits:
      "A declared form matches its wording, not its referent: the key declared and a different key named the same way match alike, and the symbol returning under another name is missed until that form is declared. Meaning words standing near an occurrence show the page putting them together; a symbol can stand for something its meaning words never name nearby, and that silence is described, not judged.",
    example: "declared key stands for freedom and home; freedom stands near it twice, home never",
  }),
  feature({
    id: "development-and-placement",
    name: "Symbol development and placement",
    tradition:
      "the developing symbol: the thing returns and its condition has changed — planted, then broken; locked, then open — so the career of the thing tells part of the story",
    definition:
      "For each candidate, the state groups found in each occurrence's company and how the earliest state compares with the latest, the abstract company kept early and late, the sequence of glossed, charged, and plain appearances, gaps and absences, thirds, stanza coverage, frame positions, and the voices and sections that carry it.",
    detection:
      "State and abstract company are read in the same stated window as the charged-context reading, occurrence by occurrence in written order. The earliest state is the first occurrence that carries a state word and the latest is the last such occurrence; a change is named only when both stand and their state groups differ. Gaps are differences of written-line positions, so blank lines do not inflate them.",
    limits:
      "State words are the observable condition, not the symbol's meaning: a key can be broken in the hand and whole in what it stands for. Company is neighbouring words, not syntax, so a state belonging to the next thing in the line is read beside the symbol and named there. Placement counts written lines as laid out; in prose paragraphs, one line can hold a page.",
    example: "seed planted, seed beside the broken key, seed named last",
  }),
  feature({
    id: "symbol-system",
    name: "Symbol system (meetings and oppositions)",
    tradition:
      "the symbol system and the opposed pair: light against shadow, seed against ash, crown against chain — things that gain their charge partly from what they stand against and what they keep meeting",
    definition:
      "Pairs of candidates that meet inside one written line or one stanza and pairs that never meet, isolated candidates, the linked groups meetings form, the authored opposition pairs present in the piece with their balance and whether the opposed things ever share a line, and which symbol families meet.",
    detection:
      "Two candidates meet in a line when both have an occurrence in it, however far apart in the line; stanza meetings are counted the same way at stanza grain. Opposition readings follow the authored pairs over all present symbols, singles included, with balance stated as the smaller count over the pair's total. Family meetings count lines holding present symbols of two families.",
    limits:
      "Meeting in a line is co-presence, not relationship: a catalogue line can gather symbols that never touch in the story, and opposed things can govern a piece from opposite ends without ever sharing a line. The authored oppositions are one tradition's pairings; a piece can oppose things the catalog pairs with something else, and the pair table shows meetings beyond the authored list.",
    example: "key and chain both present, never in one line; seed meets ash nowhere",
  }),
  feature({
    id: "named-shapes",
    name: "Named symbol shapes",
    tradition:
      "named symbol architectures across lyric, ballad, novel, and song: the single sustained symbol, the frame symbol, the glossed and the silent symbol, the opposed pair",
    definition:
      "Exact operational matches for symbol architectures — single sustained symbol, frame symbol, glossed symbol, unglossed returning symbol, transforming symbol, opposed pair, meeting opposites, crowded symbol field, late-arriving symbol, lone appearance, declared symbol absent, candidate nobody declared — each match listed with its evidence.",
    detection:
      "Each shape is a stated test over the inventory, contexts, declared meanings, development, and system readings already made; every match is listed in catalog order with the counts and positions that meet the test.",
    limits:
      "A shape match describes architecture, not meaning, genre, or quality, and matching no shape is an ordinary outcome. The tests read the catalog and the declarations as supplied; a symbol the catalog does not know and nobody declared takes part in no shape until it is added.",
    example: "glossed symbol and opposed pair, matched together",
  }),
];

export const SYMBOL_DEPTH_FEATURE_IDS: readonly SymbolDepthFeatureId[] =
  SYMBOL_DEPTH_FEATURES.map((f) => f.id);

export function getSymbolDepthFeature(
  id: string,
): SymbolDepthFeature | null {
  return SYMBOL_DEPTH_FEATURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Symbol families                                                     */
/* ------------------------------------------------------------------ */

export type SymbolFamilyId =
  | "creature"
  | "plant-and-earth"
  | "water"
  | "fire-and-light"
  | "dwelling-and-threshold"
  | "object-and-keepsake"
  | "body"
  | "road-and-voyage"
  | "sacred-and-royal"
  | "food-and-table"
  | "weather-and-season"
  | "word-and-record";

export interface SymbolFamily {
  id: SymbolFamilyId;
  name: string;
  description: string;
  provenance: Provenance;
}

export const SYMBOL_LEXICON_PROVENANCE: Provenance = {
  ...ORIGINAL_PROVENANCE,
  version: SYMBOL_DEPTH_VERSION,
  note: "Original authored starting catalog of conventional symbol things, their families, associations, and counter-readings; a writer-adjustable vocabulary, not a dictionary of meanings.",
};

function family(
  id: SymbolFamilyId,
  name: string,
  description: string,
): SymbolFamily {
  return { id, name, description, provenance: SYMBOL_LEXICON_PROVENANCE };
}

export const SYMBOL_FAMILIES: readonly SymbolFamily[] = [
  family("creature", "Creature", "Birds, beasts, and small winged things."),
  family("plant-and-earth", "Plant and earth", "Seed, root, garden, desert, stone."),
  family("water", "Water", "River, sea, tide, and shore."),
  family("fire-and-light", "Fire and light", "Flame, ash, candle, dawn, shadow."),
  family(
    "dwelling-and-threshold",
    "Dwelling and threshold",
    "Door, window, wall, gate, and the stair between floors.",
  ),
  family(
    "object-and-keepsake",
    "Object and keepsake",
    "Key, chain, ring, mirror, and other carried things.",
  ),
  family("body", "Body", "Heart, blood, bone, hand, eye, scar."),
  family(
    "road-and-voyage",
    "Road and voyage",
    "Road, crossroad, bridge, ship, and anchor.",
  ),
  family(
    "sacred-and-royal",
    "Sacred and royal",
    "Crown, altar, angel, ghost, and flag.",
  ),
  family("food-and-table", "Food and table", "Bread, salt, honey, wine, apple."),
  family(
    "weather-and-season",
    "Weather and season",
    "Winter, spring, storm, rainbow, wind.",
  ),
  family("word-and-record", "Word and record", "Book and letter."),
];

export const SYMBOL_FAMILY_IDS: readonly SymbolFamilyId[] =
  SYMBOL_FAMILIES.map((f) => f.id);

export function getSymbolFamily(id: string): SymbolFamily | null {
  return SYMBOL_FAMILIES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Conventional symbol catalog                                         */
/* ------------------------------------------------------------------ */

export type SymbolOrigin = "catalog" | "writer-added";

export interface SymbolCatalogEntry {
  id: string;
  name: string;
  family: SymbolFamilyId;
  origin: SymbolOrigin;
  /** Base wordings; ordinary inflections are folded back to these. */
  forms: readonly string[];
  /**
   * Conventional associations from some traditions, authored as
   * starting points. They state what the thing has carried
   * elsewhere, never what it must carry here.
   */
  associations: readonly string[];
  /**
   * Counter-readings the same thing has carried — the charge
   * turned around. A symbol with only one stated reading would
   * be a label, not a symbol.
   */
  counterReadings: readonly string[];
  provenance: Provenance;
}

function symbol(
  id: string,
  name: string,
  familyId: SymbolFamilyId,
  forms: readonly string[],
  associations: readonly string[],
  counterReadings: readonly string[],
): SymbolCatalogEntry {
  return {
    id,
    name,
    family: familyId,
    origin: "catalog",
    forms,
    associations,
    counterReadings,
    provenance: SYMBOL_LEXICON_PROVENANCE,
  };
}

export const SYMBOL_CATALOG: readonly SymbolCatalogEntry[] = [
  // Creature
  symbol("dove", "Dove", "creature", ["dove"],
    ["peace", "gentleness", "a message carried home"],
    ["softness that will not act", "a peace announced before it is made"]),
  symbol("crow", "Crow", "creature", ["crow"],
    ["omen", "cleverness", "the scavenger at the edge of the field"],
    ["a plain bird minding its own hunger", "wit that survives by watching"]),
  symbol("raven", "Raven", "creature", ["raven"],
    ["prophecy", "memory that will not leave", "a dark messenger"],
    ["a voice repeating what it was taught"]),
  symbol("wolf", "Wolf", "creature", ["wolf"],
    ["wildness", "hunger at the door", "the pack and its loyalty"],
    ["a creature blamed for the winter", "loyalty mistaken for threat"]),
  symbol("lamb", "Lamb", "creature", ["lamb"],
    ["innocence", "sacrifice", "gentleness led somewhere"],
    ["innocence used by whoever leads it"]),
  symbol("snake", "Snake", "creature", ["snake"],
    ["temptation", "renewal by shedding", "a danger close to the ground"],
    ["healing", "patience that waits in the grass"]),
  symbol("butterfly", "Butterfly", "creature", ["butterfly"],
    ["transformation", "a brief bright life", "the soul made visible"],
    ["beauty that cannot be kept", "change that leaves the old shape empty"]),
  // Plant and earth
  symbol("rose", "Rose", "plant-and-earth", ["rose"],
    ["love", "beauty with a defence", "a brief flowering"],
    ["love performed for show", "beauty that wounds the hand that takes it"]),
  symbol("thorn", "Thorn", "plant-and-earth", ["thorn"],
    ["pain that guards something", "a small lasting hurt", "the cost inside the gift"],
    ["a defence doing only its work"]),
  symbol("seed", "Seed", "plant-and-earth", ["seed"],
    ["beginning", "potential kept in the dark", "a future carried small"],
    ["a beginning that may never open", "something buried and forgotten"]),
  symbol("tree", "Tree", "plant-and-earth", ["tree"],
    ["endurance", "roots and reach together", "a life longer than the watcher"],
    ["something rooted that cannot leave", "shade that keeps the ground cold"]),
  symbol("root", "Root", "plant-and-earth", ["root"],
    ["origin", "what feeds from underneath", "belonging to a place"],
    ["what holds a thing where it stands", "a hidden tangle"]),
  symbol("garden", "Garden", "plant-and-earth", ["garden"],
    ["cultivated peace", "an ordered wildness", "a place tended back to life"],
    ["a peace kept by walls", "order imposed on growing things"]),
  symbol("desert", "Desert", "plant-and-earth", ["desert"],
    ["trial", "emptiness that clarifies", "a long thirst"],
    ["a freedom with nothing in the way", "land misread as empty"]),
  symbol("mountain", "Mountain", "plant-and-earth", ["mountain"],
    ["endurance", "a height to be reckoned with", "distance made solid"],
    ["an obstacle that does not care", "grandeur that dwarfs the climber"]),
  symbol("stone", "Stone", "plant-and-earth", ["stone"],
    ["permanence", "a weight carried or set down", "silence that lasts"],
    ["a heart gone hard", "a marker over something finished"]),
  // Water
  symbol("river", "River", "water", ["river"],
    ["passage", "time that does not return", "a way through"],
    ["a boundary between banks", "a current that takes what it is given"]),
  symbol("sea", "Sea", "water", ["sea"],
    ["vastness", "the unconscious depth", "a giver and taker of lives"],
    ["a surface that hides its weather", "distance that cannot be crossed by wishing"]),
  symbol("tide", "Tide", "water", ["tide"],
    ["return", "a rhythm larger than the watcher", "what comes back changed"],
    ["a pull that does not ask permission"]),
  symbol("shore", "Shore", "water", ["shore"],
    ["the edge where water gives up", "arrival", "a boundary that moves"],
    ["a margin mistaken for the destination"]),
  // Fire and light
  symbol("fire", "Fire", "fire-and-light", ["fire"],
    ["passion", "destruction that clears", "the hearth and its keeping"],
    ["a hunger that eats its own house", "warmth that must be fed to live"]),
  symbol("ash", "Ash", "fire-and-light", ["ash"],
    ["what remains after burning", "grief made light enough to scatter", "an ending that can feed soil"],
    ["a remainder with nothing left to say"]),
  symbol("candle", "Candle", "fire-and-light", ["candle"],
    ["a small kept light", "vigil", "a life measured by burning"],
    ["a light that consumes itself to be seen"]),
  symbol("light", "Light", "fire-and-light", ["light"],
    ["truth made visible", "hope", "arrival after dark"],
    ["exposure", "a glare that hides by brightness"]),
  symbol("shadow", "Shadow", "fire-and-light", ["shadow"],
    ["the unspoken part", "a following double", "shelter from glare"],
    ["a shape with no substance of its own", "the past keeping pace"]),
  symbol("dawn", "Dawn", "fire-and-light", ["dawn"],
    ["beginning", "a second chance arriving daily", "hope before proof"],
    ["a beginning that asks for work", "light that ends the shelter of night"]),
  symbol("dusk", "Dusk", "fire-and-light", ["dusk"],
    ["ending softened", "the hour between states", "rest approaching"],
    ["a light leaving before the work is done"]),
  symbol("moon", "Moon", "fire-and-light", ["moon"],
    ["cycles", "a borrowed light", "the night made navigable"],
    ["change that never settles", "a face that shows only part of itself"]),
  symbol("sun", "Sun", "fire-and-light", ["sun"],
    ["life given daily", "truth at full strength", "a centre things turn around"],
    ["a glare that withers", "a centre that cannot be approached"]),
  symbol("star", "Star", "fire-and-light", ["star"],
    ["guidance at a distance", "a wish addressed upward", "fame seen from far off"],
    ["a light already gone when seen", "guidance too far to warm anyone"]),
  // Dwelling and threshold
  symbol("door", "Door", "dwelling-and-threshold", ["door"],
    ["passage", "an invitation or a refusal", "the choice to enter"],
    ["a barrier with a handle on one side", "an exit dressed as an entrance"]),
  symbol("window", "Window", "dwelling-and-threshold", ["window"],
    ["a view kept at a distance", "longing with a frame", "light admitted on terms"],
    ["a way of watching without joining", "an opening that lets the weather argue"]),
  symbol("wall", "Wall", "dwelling-and-threshold", ["wall"],
    ["separation", "protection", "a limit that can be leaned on"],
    ["a refusal built to last", "the side of a shelter that faces away"]),
  symbol("gate", "Gate", "dwelling-and-threshold", ["gate"],
    ["a guarded passage", "permission made visible", "the edge of belonging"],
    ["a welcome that can be withdrawn"]),
  symbol("stair", "Stair", "dwelling-and-threshold", ["stair"],
    ["ascent by steps", "the way between levels of a life", "effort made countable"],
    ["a descent taken one step at a time"]),
  symbol("threshold", "Threshold", "dwelling-and-threshold", ["threshold"],
    ["the moment of crossing", "a state neither inside nor out", "a beginning with weight on it"],
    ["a place people stand without arriving"]),
  symbol("house", "House", "dwelling-and-threshold", ["house"],
    ["home and its keeping", "the self with rooms", "shelter that holds a history"],
    ["a structure that outlasts its people", "rooms that keep what was said in them"]),
  // Object and keepsake
  symbol("key", "Key", "object-and-keepsake", ["key"],
    ["access", "a secret's other half", "freedom carried small"],
    ["a lock's accomplice", "access that can be taken away"]),
  symbol("lock", "Lock", "object-and-keepsake", ["lock"],
    ["keeping safe", "a secret held shut", "a refusal with a mechanism"],
    ["protection that becomes the prison"]),
  symbol("chain", "Chain", "object-and-keepsake", ["chain"],
    ["bondage", "a link between generations", "strength made of joined pieces"],
    ["a bond chosen and kept", "a connection that holds a thing in place for its own good"]),
  symbol("cage", "Cage", "object-and-keepsake", ["cage"],
    ["captivity", "a song kept behind bars", "safety at the price of flight"],
    ["a shelter misread from outside"]),
  symbol("ring", "Ring", "object-and-keepsake", ["ring"],
    ["a vow made wearable", "a circle with no opening", "belonging announced"],
    ["a circle that cannot be stepped out of", "a promise kept as property"]),
  symbol("bell", "Bell", "object-and-keepsake", ["bell"],
    ["a call that carries", "warning", "time announced to everyone at once"],
    ["a summons nobody chose", "a sound that means whatever the hearer fears"]),
  symbol("mirror", "Mirror", "object-and-keepsake", ["mirror"],
    ["self-recognition", "truth reversed", "a double that answers"],
    ["a flattery or an accusation, depending on the light", "a surface that shows only the outside"]),
  symbol("veil", "Veil", "object-and-keepsake", ["veil"],
    ["a truth partly shown", "modesty or mourning", "a boundary made of cloth"],
    ["a hiding that draws the eye", "a separation worn willingly"]),
  symbol("thread", "Thread", "object-and-keepsake", ["thread"],
    ["connection across distance", "a story followed through a maze", "a life measured out"],
    ["a tie that can tangle", "a connection too fine to hold weight"]),
  symbol("knot", "Knot", "object-and-keepsake", ["knot"],
    ["a bond tied deliberately", "a problem pulled tight", "a place where lines cross and hold"],
    ["a tangle mistaken for a bond"]),
  symbol("sword", "Sword", "object-and-keepsake", ["sword"],
    ["power that cuts", "a decision made final", "honour carried at the side"],
    ["a tool that solves by dividing", "authority that must be fed with conflict"]),
  symbol("coin", "Coin", "object-and-keepsake", ["coin"],
    ["value made portable", "chance with two faces", "a debt settled small"],
    ["worth reduced to what it buys", "a face that hides the other face"]),
  symbol("feather", "Feather", "object-and-keepsake", ["feather"],
    ["lightness", "a message from a flight", "truth weighed against almost nothing"],
    ["a remainder of something that left", "softness with no strength in it"]),
  // Body
  symbol("heart", "Heart", "body", ["heart"],
    ["love and its courage", "the centre that keeps time", "feeling before argument"],
    ["a muscle mistaken for an oracle", "a centre that can be broken by rhythm alone"]),
  symbol("blood", "Blood", "body", ["blood"],
    ["kinship", "life given or taken", "a bond that cannot be argued with"],
    ["a debt inherited without consent", "violence made visible"]),
  symbol("bone", "Bone", "body", ["bone"],
    ["what remains", "structure under the soft parts", "an old truth dug up"],
    ["a remainder that accuses", "hardness where flexibility was needed"]),
  symbol("hand", "Hand", "body", ["hand"],
    ["agency", "help offered or withheld", "work made visible"],
    ["control reaching for things", "a grip that will not open"]),
  symbol("eye", "Eye", "body", ["eye"],
    ["witness", "being seen", "attention that judges or blesses"],
    ["surveillance", "a seeing that never blinks"]),
  symbol("scar", "Scar", "body", ["scar"],
    ["a wound that closed", "proof of survival carried on the skin", "a story the body tells first"],
    ["a healing that changed the shape", "a mark read by strangers as the whole story"]),
  // Road and voyage
  symbol("road", "Road", "road-and-voyage", ["road"],
    ["a life underway", "departure and return", "a way made by walking"],
    ["a route chosen by whoever built it", "a leaving dressed as a journey"]),
  symbol("crossroad", "Crossroad", "road-and-voyage", ["crossroad"],
    ["a decision that cannot be unmade", "a meeting of directions", "a bargain offered at the turning"],
    ["a place passed through without choosing"]),
  symbol("bridge", "Bridge", "road-and-voyage", ["bridge"],
    ["connection over a divide", "a crossing made possible", "a truce built in timber or stone"],
    ["a connection that can be burned from either end", "a crossing that charges a toll"]),
  symbol("compass", "Compass", "road-and-voyage", ["compass"],
    ["direction kept when landmarks fail", "a private north", "conscience as an instrument"],
    ["a north that is not the traveller's", "certainty about direction, none about destination"]),
  symbol("ship", "Ship", "road-and-voyage", ["ship"],
    ["a vessel carrying many fates together", "departure beyond walking distance", "a small ordered world"],
    ["a structure that can sink with everyone aboard"]),
  symbol("anchor", "Anchor", "road-and-voyage", ["anchor"],
    ["steadfastness", "what keeps a thing from drifting", "hope with weight on it"],
    ["a weight that prevents departure", "safety that holds a thing in deep water"]),
  symbol("lighthouse", "Lighthouse", "road-and-voyage", ["lighthouse"],
    ["guidance that stays in one place", "warning offered to strangers", "a kept light at the edge"],
    ["a light that marks the danger it cannot remove"]),
  // Sacred and royal
  symbol("crown", "Crown", "sacred-and-royal", ["crown"],
    ["authority made wearable", "honour and its weight", "a summit reached"],
    ["a burden mistaken for a prize", "authority that must be performed to exist"]),
  symbol("altar", "Altar", "sacred-and-royal", ["altar"],
    ["an offering place", "a vow made in public", "what a life is laid on"],
    ["a table where something must be given up"]),
  symbol("angel", "Angel", "sacred-and-royal", ["angel"],
    ["a messenger", "protection from beyond the visible", "goodness with wings"],
    ["a messenger whose news is not always welcome"]),
  symbol("ghost", "Ghost", "sacred-and-royal", ["ghost"],
    ["the past refusing to leave", "a presence made of absence", "an unpaid debt of memory"],
    ["a memory mistaken for a visitor"]),
  symbol("flag", "Flag", "sacred-and-royal", ["flag"],
    ["belonging announced", "a claim planted", "identity made to be seen from far off"],
    ["a cloth people are asked to die for", "a signal that can be lowered"]),
  // Food and table
  symbol("bread", "Bread", "food-and-table", ["bread"],
    ["sustenance", "work turned into food", "what is broken and shared"],
    ["the bare minimum dressed as enough"]),
  symbol("salt", "Salt", "food-and-table", ["salt"],
    ["preservation", "a covenant kept in small amounts", "flavour and sting together"],
    ["a wound made to smart", "a land made barren"]),
  symbol("honey", "Honey", "food-and-table", ["honey"],
    ["sweetness gathered slowly", "words that persuade", "a stored summer"],
    ["sweetness that traps what lands in it"]),
  symbol("wine", "Wine", "food-and-table", ["wine"],
    ["celebration", "truth loosened", "a harvest transformed by waiting"],
    ["a loosening that goes too far", "a sacrament or an escape, by the cup"]),
  symbol("apple", "Apple", "food-and-table", ["apple"],
    ["temptation offered", "knowledge with a skin on it", "an orchard's promise"],
    ["a gift that may be poisoned", "health reduced to a saying"]),
  // Weather and season
  symbol("winter", "Winter", "weather-and-season", ["winter", "snow", "frost"],
    ["hardship endured", "a world put to sleep", "purity that covers"],
    ["a covering that hides what is underneath", "a season mistaken for an ending"]),
  symbol("spring", "Spring", "weather-and-season", ["spring"],
    ["renewal", "a return of colour", "hope with evidence"],
    ["a renewal that asks the old growth to be cleared"]),
  symbol("storm", "Storm", "weather-and-season", ["storm"],
    ["upheaval", "a truth arriving all at once", "power that does not negotiate"],
    ["destruction mistaken for cleansing"]),
  symbol("rainbow", "Rainbow", "weather-and-season", ["rainbow"],
    ["a promise after rain", "many colours held in one arc", "a bridge that cannot be walked on"],
    ["a promise that vanishes when approached"]),
  symbol("wind", "Wind", "weather-and-season", ["wind"],
    ["change arriving unseen", "a spirit in motion", "news carried from elsewhere"],
    ["a force that scatters what was gathered", "words with nothing behind them"]),
  // Word and record
  symbol("book", "Book", "word-and-record", ["book"],
    ["a life recorded", "knowledge kept between covers", "a world that can be reopened"],
    ["a record mistaken for the life", "a closed cover keeping its counsel"]),
  symbol("letter", "Letter", "word-and-record", ["letter"],
    ["a message across absence", "words kept after the voice is gone", "an intention delivered late"],
    ["a message that arrives after it can help", "words read by the wrong eyes"]),
];

export const SYMBOL_CATALOG_IDS: readonly string[] = SYMBOL_CATALOG.map(
  (entry) => entry.id,
);

export function getSymbolCatalogEntry(
  id: string,
): SymbolCatalogEntry | null {
  return SYMBOL_CATALOG.find((entry) => entry.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Oppositions                                                         */
/* ------------------------------------------------------------------ */

export interface SymbolOpposition {
  id: string;
  name: string;
  firstId: string;
  secondId: string;
  /** The axis the pair stands on, in plain language. */
  axis: string;
  definition: string;
  limits: string;
  provenance: Provenance;
}

function opposition(
  id: string,
  name: string,
  firstId: string,
  secondId: string,
  axis: string,
): SymbolOpposition {
  const first = getSymbolCatalogEntry(firstId);
  const second = getSymbolCatalogEntry(secondId);
  return {
    id,
    name,
    firstId,
    secondId,
    axis,
    definition: `The ${first?.name.toLowerCase() ?? firstId} and the ${second?.name.toLowerCase() ?? secondId} present in one piece, read for balance and for whether they ever stand in one written line together.`,
    limits:
      "An authored pairing from one tradition of reading. A piece can set these things side by side as allies, or oppose either of them to something else entirely; co-presence and balance describe the page, not the relationship.",
    provenance: SYMBOL_LEXICON_PROVENANCE,
  };
}

export const SYMBOL_OPPOSITIONS: readonly SymbolOpposition[] = [
  opposition("light-shadow", "Light and shadow", "light", "shadow",
    "what is shown against what follows unspoken"),
  opposition("dawn-dusk", "Dawn and dusk", "dawn", "dusk",
    "beginning against ending, at the two edges of the day"),
  opposition("key-chain", "Key and chain", "key", "chain",
    "access against bondage, both carried small"),
  opposition("door-wall", "Door and wall", "door", "wall",
    "passage against separation in the same building"),
  opposition("seed-ash", "Seed and ash", "seed", "ash",
    "what is planted against what remains after burning"),
  opposition("dove-crow", "Dove and crow", "dove", "crow",
    "the gentle messenger against the dark omen"),
  opposition("lamb-wolf", "Lamb and wolf", "lamb", "wolf",
    "innocence against the hunger that watches it"),
  opposition("crown-chain", "Crown and chain", "crown", "chain",
    "authority against bondage, both worn"),
  opposition("river-desert", "River and desert", "river", "desert",
    "the way through water against the way through thirst"),
  opposition("fire-sea", "Fire and sea", "fire", "sea",
    "the element that consumes against the element that drowns"),
  opposition("mirror-veil", "Mirror and veil", "mirror", "veil",
    "showing against covering, both at the face"),
  opposition("winter-spring", "Winter and spring", "winter", "spring",
    "the world asleep against the world returning"),
];

export const SYMBOL_OPPOSITION_IDS: readonly string[] =
  SYMBOL_OPPOSITIONS.map((pair) => pair.id);

export function getSymbolOpposition(id: string): SymbolOpposition | null {
  return SYMBOL_OPPOSITIONS.find((pair) => pair.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* State groups                                                        */
/* ------------------------------------------------------------------ */

export type SymbolStateGroupId =
  | "opening"
  | "closing"
  | "breaking"
  | "mending"
  | "losing-and-hiding"
  | "finding-and-returning"
  | "ending-and-fading"
  | "growing"
  | "held-and-kept";

export interface SymbolStateGroup {
  id: SymbolStateGroupId;
  name: string;
  description: string;
  /** Base forms; ordinary inflections are folded back to these. */
  words: readonly string[];
  provenance: Provenance;
}

function stateGroup(
  id: SymbolStateGroupId,
  name: string,
  description: string,
  words: readonly string[],
): SymbolStateGroup {
  return {
    id,
    name,
    description,
    words,
    provenance: SYMBOL_LEXICON_PROVENANCE,
  };
}

export const SYMBOL_STATE_GROUPS: readonly SymbolStateGroup[] = [
  stateGroup("opening", "Opening",
    "Opened, unlocked, released, unfolded.",
    ["open", "unlock", "unbar", "unfold", "unseal", "release"]),
  stateGroup("closing", "Closing",
    "Closed, shut, locked, sealed, barred.",
    ["close", "shut", "lock", "seal", "bar", "latch"]),
  stateGroup("breaking", "Breaking",
    "Broken, cracked, shattered, torn, split.",
    ["break", "crack", "shatter", "tear", "split", "snap"]),
  stateGroup("mending", "Mending",
    "Mended, repaired, healed, stitched, patched.",
    ["mend", "repair", "heal", "stitch", "patch"]),
  stateGroup("losing-and-hiding", "Losing and hiding",
    "Lost, buried, hidden, vanished, gone.",
    ["lose", "bury", "hide", "vanish", "missing", "gone"]),
  stateGroup("finding-and-returning", "Finding and returning",
    "Found, returned, recovered, uncovered, reclaimed.",
    ["find", "return", "recover", "uncover", "reclaim", "restore"]),
  stateGroup("ending-and-fading", "Ending and fading",
    "Burned, extinguished, faded, withered, melted.",
    ["burn", "extinguish", "fade", "wither", "melt"]),
  stateGroup("growing", "Growing",
    "Grown, planted, bloomed, sprouted, risen.",
    ["grow", "plant", "bloom", "sprout", "rise", "blossom"]),
  stateGroup("held-and-kept", "Held and kept",
    "Held, kept, carried, worn, guarded, clutched.",
    ["hold", "keep", "carry", "wear", "guard", "clutch"]),
];

export const SYMBOL_STATE_GROUP_IDS: readonly SymbolStateGroupId[] =
  SYMBOL_STATE_GROUPS.map((group) => group.id);

export function getSymbolStateGroup(
  id: string,
): SymbolStateGroup | null {
  return SYMBOL_STATE_GROUPS.find((group) => group.id === id) ?? null;
}

/**
 * Wording that glosses a symbol outright — the page saying what
 * a thing stands for instead of leaving it to company. Matched
 * as normalized word sequences inside a line.
 */
export const SYMBOL_GLOSS_MARKERS: readonly string[] = [
  "stood for",
  "stands for",
  "stand for",
  "symbol of",
  "symbol for",
  "a symbol",
  "sign of",
  "emblem of",
  "an emblem",
  "meant",
  "means",
  "meaning of",
  "represented",
  "represents",
  "representing",
  "in place of",
  "reminder of",
];

/* ------------------------------------------------------------------ */
/* Occurrence cues                                                     */
/* ------------------------------------------------------------------ */

export type SymbolCueId =
  | "explicit-gloss"
  | "abstract-company"
  | "state-company"
  | "negated"
  | "addressed"
  | "possessive-company"
  | "capitalized"
  | "line-opening"
  | "line-closing"
  | "repeated-in-line"
  | "question-line";

/** Cues that make an occurrence read as charged company. */
export const SYMBOL_CHARGING_CUE_IDS: readonly SymbolCueId[] = [
  "abstract-company",
  "state-company",
  "negated",
  "addressed",
];

export interface SymbolCue {
  id: SymbolCueId;
  name: string;
  definition: string;
  limits: string;
  provenance: Provenance;
}

function cue(
  id: SymbolCueId,
  name: string,
  definition: string,
  limits: string,
): SymbolCue {
  return { id, name, definition, limits, provenance: FEATURE_PROVENANCE };
}

export const SYMBOL_CUES: readonly SymbolCue[] = [
  cue("explicit-gloss", "Explicit gloss",
    "Gloss wording (\"stood for\", \"meant\", \"a symbol of\") stands within the stated window of the occurrence, the page saying outright what the thing stands for.",
    "A gloss can be a character's reading rather than the piece's, and gloss wording near a symbol can belong to a neighbouring thing; the marker is named beside the occurrence."),
  cue("abstract-company", "Abstract company",
    "An abstract word (freedom, grief, memory) stands within the stated window, putting the concrete thing beside the idea it might carry.",
    "Abstract neighbours arrive by accident as well as by design, and the abstract list is an authored starting vocabulary the writer can extend."),
  cue("state-company", "State company",
    "A state word (broken, buried, opened, kept) stands within the stated window, showing the condition the thing is found in.",
    "The window is words, not syntax: a state belonging to the next thing in the line is read beside the symbol and named there."),
  cue("negated", "Negated",
    "A negation (not, no, never, without) stands in the few words before the occurrence — the thing invoked by its absence or refusal.",
    "Negation before a symbol can govern another word in the clause; the negation word is named beside the occurrence."),
  cue("addressed", "Addressed",
    "The occurrence is spoken to directly, with \"o\" or \"oh\" immediately before it.",
    "Direct address is read from that one observable shape; apostrophe without the marker is invisible here."),
  cue("possessive-company", "Possessive company",
    "A possessive (her, my, Mara's) stands within two words before the occurrence — the thing kept by someone in particular.",
    "Possession can be plain furniture (her key, her coat); the cue records keeping, not charge, and does not by itself make an occurrence charged."),
  cue("capitalized", "Capitalized",
    "The occurrence is capitalized mid-line, set apart from the ordinary nouns around it.",
    "Capitalization can mark a name, a title, or a house style; it is recorded as framing, not as proof of charge."),
  cue("line-opening", "Line opening",
    "The occurrence opens its written line.",
    "Line position reads the layout as supplied; in prose paragraphs the opening of a line is the opening of a paragraph."),
  cue("line-closing", "Line closing",
    "The occurrence closes its written line, where the ear rests longest.",
    "Line position reads the layout as supplied; a closing word can be there for rhyme or metre alone."),
  cue("repeated-in-line", "Repeated in line",
    "The same symbol stands more than once in this written line.",
    "Repetition inside a line can be a list, a refrain fragment, or an insistence; the count beside the occurrence says how often."),
  cue("question-line", "Question line",
    "The occurrence stands in a line carrying a question mark — the thing put under inquiry.",
    "The question can be aimed at anything in the line; the cue records the line's shape, not its target."),
];

export const SYMBOL_CUE_IDS: readonly SymbolCueId[] = SYMBOL_CUES.map(
  (entry) => entry.id,
);

export function getSymbolCue(id: string): SymbolCue | null {
  return SYMBOL_CUES.find((entry) => entry.id === id) ?? null;
}

export type SymbolContextKind =
  | "explicitly-glossed"
  | "charged-company"
  | "plain-company";

export const SYMBOL_CONTEXT_KINDS: readonly SymbolContextKind[] = [
  "explicitly-glossed",
  "charged-company",
  "plain-company",
];

/* ------------------------------------------------------------------ */
/* Word helpers                                                        */
/* ------------------------------------------------------------------ */

/** Lowercase a word, straighten apostrophes, strip a possessive. */
export function normalizeSymbolWord(word: string): string {
  return normalizeMotifWord(word);
}

/** Normalized words of a text: case and punctuation set aside. */
export function normalizeSymbolWords(text: string): string[] {
  return normalizeMotifWords(text);
}

/**
 * Candidate base forms for a word, most literal first. Symbol
 * forms match a token when their candidate bases meet, so
 * "ashes" gathers with "ash" and "keys" with "key".
 */
export function symbolWordBases(word: string): string[] {
  return motifWordBases(word);
}

/** A name as a symbol id: normalized words joined with hyphens. */
export function symbolIdForName(name: string): string {
  return normalizeSymbolWords(name).join("-");
}

/**
 * The catalog symbol a single word belongs to by form family,
 * or null. Catalog order decides where a word could belong to
 * two entries.
 */
export function catalogSymbolForWord(
  word: string,
): SymbolCatalogEntry | null {
  const bases = new Set(symbolWordBases(word));
  if (bases.size === 0) return null;
  for (const entry of SYMBOL_CATALOG) {
    for (const form of entry.forms) {
      if (symbolWordBases(form).some((base) => bases.has(base))) {
        return entry;
      }
    }
  }
  return null;
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */

export interface SymbolDepthLineInput {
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

export interface DeclaredSymbolInput {
  /** The writer's name for the symbol, as stated. */
  name: string;
  /**
   * Wordings the symbol appears under, e.g. ["brass key", "key"].
   * When absent, the name itself is the one form read.
   */
  forms?: readonly string[];
  /**
   * What the writer says the symbol stands for, in the writer's
   * words, e.g. ["freedom", "letting go"]. Read against the
   * page: which of these wordings ever stand near the symbol.
   */
  meanings?: readonly string[];
}

export interface AdditionalSymbolInput {
  /** The writer's name for the symbol, as stated. */
  name: string;
  /**
   * Wordings the symbol appears under. When absent, the name
   * itself is the one form read.
   */
  forms?: readonly string[];
  /** The writer's associations, kept beside the symbol. */
  associations?: readonly string[];
  /** Counter-readings the writer states for it. */
  counterReadings?: readonly string[];
  /** Family for the reading; defaults to object and keepsake. */
  family?: SymbolFamilyId;
}

export interface SymbolDepthInput {
  lines: readonly (string | SymbolDepthLineInput)[];
  /**
   * Appearances a symbol needs to read as a returning candidate.
   * A single explicitly glossed appearance reads as a candidate
   * at any minimum, named as glossed. Default 2.
   */
  minOccurrences?: number;
  /**
   * Neighbouring words read as an occurrence's company, each
   * side, inside its own line. Default 4.
   */
  contextWindowWords?: number;
  /** Writer-added symbols joining the catalog for this reading. */
  additionalSymbols?: readonly AdditionalSymbolInput[];
  /**
   * Catalog or writer-added symbols left out of this reading,
   * named by id, name, or form — for a word the writer uses in
   * a sense the catalog does not mean.
   */
  excludedSymbols?: readonly string[];
  /** Writer-added abstract words for this reading only. */
  additionalAbstractWords?: readonly string[];
  /** Symbols the writer declares, with what they stand for. */
  declaredSymbols?: readonly DeclaredSymbolInput[];
}

/** Lines as an input object, a bare line list, or one text block. */
export type SymbolDepthTextInput =
  | string
  | readonly string[]
  | SymbolDepthInput;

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

interface ResolvedOptions {
  minOccurrences: number;
  contextWindowWords: number;
}

interface SymbolToken {
  text: string;
  normalized: string;
  bases: readonly string[];
  writtenIndex: number;
  lineIndex: number;
  tokenIndex: number;
  stanzaIndex: number;
  voice: string | null;
  section: string | null;
  capitalized: boolean;
  possessive: boolean;
}

interface SymbolWrittenLine {
  writtenIndex: number;
  lineIndex: number;
  text: string;
  stanzaIndex: number;
  positionInStanza: number;
  stanzaLineCount: number;
  voice: string | null;
  section: string | null;
  question: boolean;
  tokens: readonly SymbolToken[];
}

export interface SymbolStateHit {
  groupId: SymbolStateGroupId;
  /** The state word as normalized. */
  word: string;
  /** The state word as written. */
  displayWord: string;
}

export interface SymbolOccurrence {
  symbolId: string;
  /** Occurrence number for this symbol in written order, from 0. */
  occurrenceIndex: number;
  writtenIndex: number;
  lineIndex: number;
  tokenIndex: number;
  /** Words the matched form spans. */
  spanWords: number;
  /** The matched form, normalized. */
  form: string;
  /** The occurrence as written. */
  displayForm: string;
  lineText: string;
  stanzaIndex: number;
  voice: string | null;
  section: string | null;
  cueIds: readonly SymbolCueId[];
  contextKind: SymbolContextKind;
  /** Gloss marker wordings found in company, in written order. */
  glossMarkers: readonly string[];
  /** Abstract words in company, normalized, in written order. */
  abstractWords: readonly string[];
  /** State words in company, in written order. */
  stateHits: readonly SymbolStateHit[];
  negationWords: readonly string[];
  possessiveWords: readonly string[];
}

interface DeclaredSymbol {
  name: string;
  forms: readonly (readonly string[])[];
  formTexts: readonly string[];
  meanings: readonly string[];
  meaningForms: readonly (readonly string[])[];
  omittedFormCount: number;
  omittedMeaningCount: number;
}

interface ParsedInput {
  lines: readonly SymbolWrittenLine[];
  omittedWrittenLineCount: number;
  omittedWordCount: number;
  stanzaCount: number;
  wordCount: number;
  options: ResolvedOptions;
  /** Resolved catalog: writer-added first, then catalog order. */
  entries: readonly SymbolCatalogEntry[];
  customSymbolCount: number;
  excludedSymbolCount: number;
  declared: readonly DeclaredSymbol[];
  omittedDeclaredCount: number;
  occurrences: readonly SymbolOccurrence[];
  occurrencesById: ReadonlyMap<string, readonly SymbolOccurrence[]>;
  notes: readonly string[];
}

function normalizeInput(input: SymbolDepthTextInput): SymbolDepthInput {
  if (typeof input === "string") return { lines: input.split(/\r?\n/) };
  if (Array.isArray(input)) return { lines: input as readonly string[] };
  return input as SymbolDepthInput;
}

function resolveOptions(
  input: SymbolDepthInput,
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
      DEFAULT_MIN_SYMBOL_OCCURRENCES,
      2,
      100,
      "minimum symbol occurrences",
    ),
    contextWindowWords: whole(
      input.contextWindowWords,
      DEFAULT_SYMBOL_CONTEXT_WINDOW,
      1,
      12,
      "context window words",
    ),
  };
}

function parseForms(
  stated: readonly string[] | undefined,
  fallbackName: string,
  ownerLabel: string,
  notes: string[],
): { forms: string[][]; formTexts: string[]; omittedFormCount: number } {
  const statedForms = stated && stated.length > 0 ? stated : [fallbackName];
  const forms: string[][] = [];
  const formTexts: string[] = [];
  const seen = new Set<string>();
  let omittedFormCount = 0;
  for (const form of statedForms) {
    const words = normalizeSymbolWords(form ?? "");
    if (words.length === 0) {
      notes.push(
        `A form of ${ownerLabel} held no words and was left out.`,
      );
      continue;
    }
    const key = words.join(" ");
    if (seen.has(key)) continue;
    seen.add(key);
    if (forms.length >= MAX_SYMBOL_FORMS_PER_ENTRY) {
      omittedFormCount++;
      continue;
    }
    forms.push(words);
    formTexts.push(key);
  }
  return { forms, formTexts, omittedFormCount };
}

function resolveCatalog(
  input: SymbolDepthInput,
  notes: string[],
): {
  entries: SymbolCatalogEntry[];
  customSymbolCount: number;
  excludedSymbolCount: number;
} {
  const excludedKeys = new Set<string>();
  for (const raw of input.excludedSymbols ?? []) {
    const key = normalizeSymbolWords(raw ?? "").join(" ");
    const slug = symbolIdForName(raw ?? "");
    if (key) excludedKeys.add(key);
    if (slug) excludedKeys.add(slug);
  }
  const matchesExclusion = (entry: SymbolCatalogEntry): boolean =>
    excludedKeys.has(entry.id) ||
    excludedKeys.has(normalizeSymbolWords(entry.name).join(" ")) ||
    entry.forms.some((form) =>
      excludedKeys.has(normalizeSymbolWords(form).join(" ")),
    );

  const matchedExclusions = new Set<string>();
  let excludedSymbolCount = 0;
  const catalogKept: SymbolCatalogEntry[] = [];
  for (const entry of SYMBOL_CATALOG) {
    if (matchesExclusion(entry)) {
      excludedSymbolCount++;
      matchedExclusions.add(entry.id);
    } else {
      catalogKept.push(entry);
    }
  }
  if (excludedSymbolCount > 0) {
    notes.push(
      `${excludedSymbolCount} catalog ${plural(excludedSymbolCount, "symbol")} ${excludedSymbolCount === 1 ? "was" : "were"} left out of this reading at the writer's stated exclusion: ${[...matchedExclusions].sort().join(", ")}. The words still count in the piece's word total.`,
    );
  }

  const custom: SymbolCatalogEntry[] = [];
  const seenIds = new Set(catalogKept.map((entry) => entry.id));
  const seenNames = new Set(
    catalogKept.map((entry) =>
      normalizeSymbolWords(entry.name).join(" "),
    ),
  );
  let omittedCustomCount = 0;
  for (const added of input.additionalSymbols ?? []) {
    const name = added?.name?.trim() ?? "";
    if (!name) {
      notes.push(
        "A writer-added symbol with no name was left out; a symbol is read at the name and forms the writer states.",
      );
      continue;
    }
    const id = symbolIdForName(name);
    const nameKey = normalizeSymbolWords(name).join(" ");
    if (excludedKeys.has(id) || excludedKeys.has(nameKey)) {
      excludedSymbolCount++;
      notes.push(
        `The writer-added symbol "${name}" was also named in the exclusions and was left out of this reading.`,
      );
      continue;
    }
    if (!id || seenIds.has(id) || seenNames.has(nameKey)) {
      notes.push(
        `The writer-added symbol "${name}" carries the id or name of a symbol already in the reading and was left out; declaring it with its meanings reads it beside the catalog entry instead.`,
      );
      continue;
    }
    if (custom.length >= MAX_ADDITIONAL_SYMBOLS) {
      omittedCustomCount++;
      continue;
    }
    const { forms, formTexts } = parseForms(
      added.forms,
      name,
      `the writer-added symbol "${name}"`,
      notes,
    );
    if (forms.length === 0) {
      notes.push(
        `The writer-added symbol "${name}" stated no readable form and was left out of the reading.`,
      );
      continue;
    }
    const familyId =
      added.family && getSymbolFamily(added.family)
        ? added.family
        : "object-and-keepsake";
    if (added.family && !getSymbolFamily(added.family)) {
      notes.push(
        `The family stated for the writer-added symbol "${name}" is not one of the catalog families; it is read with the objects and keepsakes for this reading.`,
      );
    }
    const cleanList = (
      values: readonly string[] | undefined,
    ): string[] => {
      const out: string[] = [];
      for (const value of values ?? []) {
        const text = (value ?? "").trim();
        if (text && !out.includes(text)) out.push(text);
        if (out.length >= MAX_SYMBOL_ASSOCIATIONS) break;
      }
      return out;
    };
    seenIds.add(id);
    seenNames.add(nameKey);
    custom.push({
      id,
      name,
      family: familyId,
      origin: "writer-added",
      forms: formTexts,
      associations: cleanList(added.associations),
      counterReadings: cleanList(added.counterReadings),
      provenance: {
        ...ORIGINAL_PROVENANCE,
        version: SYMBOL_DEPTH_VERSION,
        note: "Writer-added symbol and associations, read as stated for this reading only.",
      },
    });
  }
  if (omittedCustomCount > 0) {
    notes.push(
      `${omittedCustomCount} writer-added ${plural(omittedCustomCount, "symbol")} past the first ${MAX_ADDITIONAL_SYMBOLS} were counted here and left out of the reading.`,
    );
  }
  const unmatchedExclusions = [...excludedKeys].filter(
    (key) =>
      !matchedExclusions.has(key) &&
      !SYMBOL_CATALOG.some(
        (entry) =>
          entry.id === key ||
          normalizeSymbolWords(entry.name).join(" ") === key ||
          entry.forms.some(
            (form) => normalizeSymbolWords(form).join(" ") === key,
          ),
      ) &&
      !custom.some(
        (entry) =>
          entry.id === key ||
          normalizeSymbolWords(entry.name).join(" ") === key,
      ),
  );
  if (unmatchedExclusions.length > 0) {
    notes.push(
      `These exclusions named no symbol in the reading and set nothing aside: ${unmatchedExclusions.sort().join(", ")}.`,
    );
  }
  return {
    entries: [...custom, ...catalogKept],
    customSymbolCount: custom.length,
    excludedSymbolCount,
  };
}

function parseDeclared(
  input: SymbolDepthInput,
  notes: string[],
): { declared: DeclaredSymbol[]; omittedDeclaredCount: number } {
  const declared: DeclaredSymbol[] = [];
  const seenNames = new Set<string>();
  let omittedDeclaredCount = 0;
  for (const entry of input.declaredSymbols ?? []) {
    const name = entry?.name?.trim() ?? "";
    if (!name) {
      notes.push(
        "A declared symbol with no name was left out; a declaration is read at the name, forms, and meanings the writer states.",
      );
      continue;
    }
    const nameKey = normalizeSymbolWords(name).join(" ");
    if (seenNames.has(nameKey)) {
      notes.push(
        `The declared symbol "${name}" was stated more than once and is read once, at its first statement.`,
      );
      continue;
    }
    seenNames.add(nameKey);
    if (declared.length >= MAX_DECLARED_SYMBOLS) {
      omittedDeclaredCount++;
      continue;
    }
    const { forms, formTexts, omittedFormCount } = parseForms(
      entry.forms,
      name,
      `the declared symbol "${name}"`,
      notes,
    );
    if (forms.length === 0) {
      notes.push(
        `The declared symbol "${name}" stated no readable form and was left out of the declared reading.`,
      );
      continue;
    }
    const meanings: string[] = [];
    const meaningForms: string[][] = [];
    const seenMeanings = new Set<string>();
    let omittedMeaningCount = 0;
    for (const meaning of entry.meanings ?? []) {
      const words = normalizeSymbolWords(meaning ?? "");
      if (words.length === 0) {
        notes.push(
          `A meaning of the declared symbol "${name}" held no words and was left out.`,
        );
        continue;
      }
      const key = words.join(" ");
      if (seenMeanings.has(key)) continue;
      seenMeanings.add(key);
      if (meanings.length >= MAX_DECLARED_MEANINGS) {
        omittedMeaningCount++;
        continue;
      }
      meanings.push(key);
      meaningForms.push(words);
    }
    if ((entry.meanings ?? []).length === 0) {
      notes.push(
        `The declared symbol "${name}" states no meanings; its appearances are read, and what it stands for stays unstated in this reading.`,
      );
    }
    declared.push({
      name,
      forms,
      formTexts,
      meanings,
      meaningForms,
      omittedFormCount,
      omittedMeaningCount,
    });
  }
  if (omittedDeclaredCount > 0) {
    notes.push(
      `${omittedDeclaredCount} declared ${plural(omittedDeclaredCount, "symbol")} past the first ${MAX_DECLARED_SYMBOLS} were counted here and left out of the declared reading.`,
    );
  }
  return { declared, omittedDeclaredCount };
}

const WORD_PATTERN = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*/gu;
const NEGATION_WORDS: ReadonlySet<string> = new Set([
  "not", "no", "never", "without", "nor", "none",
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

interface FormMatcher {
  entry: SymbolCatalogEntry;
  formText: string;
  words: readonly string[];
  /** Candidate bases for a single-word form; null for phrases. */
  bases: ReadonlySet<string> | null;
  priority: number;
}

function buildMatchers(
  entries: readonly SymbolCatalogEntry[],
): FormMatcher[] {
  const matchers: FormMatcher[] = [];
  entries.forEach((entry, priority) => {
    for (const form of entry.forms) {
      const words = normalizeSymbolWords(form);
      if (words.length === 0) continue;
      matchers.push({
        entry,
        formText: words.join(" "),
        words,
        bases:
          words.length === 1
            ? new Set(
                symbolWordBases(words[0]).filter(
                  (base) => base.length >= 3,
                ),
              )
            : null,
        priority,
      });
    }
  });
  return matchers;
}

function parseInput(rawInput: SymbolDepthTextInput): ParsedInput {
  const input = normalizeInput(rawInput);
  const notes: string[] = [];
  const options = resolveOptions(input, notes);
  const { entries, customSymbolCount, excludedSymbolCount } =
    resolveCatalog(input, notes);
  const { declared, omittedDeclaredCount } = parseDeclared(input, notes);

  const abstractBases = new Set<string>();
  const addAbstract = (word: string) => {
    for (const base of symbolWordBases(word)) {
      if (base.length >= 3) abstractBases.add(base);
    }
  };
  for (const word of ABSTRACT_TENOR_WORDS) addAbstract(word);
  for (const word of input.additionalAbstractWords ?? []) {
    const words = normalizeSymbolWords(word ?? "");
    if (words.length !== 1) {
      if (words.length > 1) {
        notes.push(
          `The additional abstract wording "${word}" holds more than one word and was left out; these options take single words.`,
        );
      }
      continue;
    }
    addAbstract(words[0]);
  }

  const stateGroupsByBase = new Map<string, SymbolStateGroupId[]>();
  for (const group of SYMBOL_STATE_GROUPS) {
    for (const word of group.words) {
      for (const base of symbolWordBases(word)) {
        if (base.length < 3) continue;
        const existing = stateGroupsByBase.get(base);
        if (existing) {
          if (!existing.includes(group.id)) existing.push(group.id);
        } else {
          stateGroupsByBase.set(base, [group.id]);
        }
      }
    }
  }

  interface DraftLine {
    lineIndex: number;
    text: string;
    stanzaIndex: number;
    voice: string | null;
    section: string | null;
    question: boolean;
    rawTokens: { text: string; normalized: string }[];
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
    if (drafts.length >= MAX_SYMBOL_LINES) {
      omittedWrittenLineCount++;
      omittedWordCount += matches.length;
      return;
    }
    const rawTokens: DraftLine["rawTokens"] = [];
    for (const match of matches) {
      if (wordsRead >= MAX_SYMBOL_WORDS) {
        omittedWordCount++;
        continue;
      }
      wordsRead++;
      rawTokens.push({
        text: match[0],
        normalized: normalizeSymbolWord(match[0]),
      });
    }
    drafts.push({
      lineIndex,
      text: text.trim(),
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
  const lines: SymbolWrittenLine[] = drafts.map((draft, writtenIndex) => {
    const positionInStanza = stanzaSeen.get(draft.stanzaIndex) ?? 0;
    stanzaSeen.set(draft.stanzaIndex, positionInStanza + 1);
    const tokens: SymbolToken[] = draft.rawTokens.map(
      (rawToken, tokenIndex) => ({
        text: rawToken.text,
        normalized: rawToken.normalized,
        bases: symbolWordBases(rawToken.normalized),
        writtenIndex,
        lineIndex: draft.lineIndex,
        tokenIndex,
        stanzaIndex: draft.stanzaIndex,
        voice: draft.voice,
        section: draft.section,
        capitalized:
          /^\p{Lu}/u.test(rawToken.text) &&
          rawToken.text !== rawToken.text.toUpperCase(),
        possessive: /['’]s$/i.test(rawToken.text),
      }),
    );
    return {
      writtenIndex,
      lineIndex: draft.lineIndex,
      text: draft.text,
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
      `${omittedWrittenLineCount} written ${plural(omittedWrittenLineCount, "line")} and ${omittedWordCount} ${plural(omittedWordCount, "word")} past the reading caps (${MAX_SYMBOL_LINES} lines, ${MAX_SYMBOL_WORDS} words) were counted here and left out of the readings, so every figure describes the lines and words read.`,
    );
  }

  // Symbol occurrences: longest wording first where forms
  // overlap, writer-added entries before catalog entries at the
  // same span, then catalog order.
  const matchers = buildMatchers(entries);
  interface RawOccurrence {
    entry: SymbolCatalogEntry;
    line: SymbolWrittenLine;
    tokenIndex: number;
    spanWords: number;
    form: string;
  }
  const rawOccurrences: RawOccurrence[] = [];
  for (const line of lines) {
    let index = 0;
    while (index < line.tokens.length) {
      let best: FormMatcher | null = null;
      for (const matcher of matchers) {
        const span = matcher.words.length;
        if (index + span > line.tokens.length) continue;
        const matches =
          matcher.bases !== null
            ? basesMeet(line.tokens[index].bases, matcher.bases)
            : matcher.words.every(
                (word, offset) =>
                  line.tokens[index + offset].normalized === word,
              );
        if (!matches) continue;
        if (
          best === null ||
          span > best.words.length ||
          (span === best.words.length && matcher.priority < best.priority)
        ) {
          best = matcher;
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
        form: best.formText,
      });
      index += best.words.length;
    }
  }

  const lineSymbolCounts = new Map<string, number>();
  for (const raw of rawOccurrences) {
    const key = `${raw.entry.id}@${raw.line.writtenIndex}`;
    lineSymbolCounts.set(key, (lineSymbolCounts.get(key) ?? 0) + 1);
  }
  const glossForms = SYMBOL_GLOSS_MARKERS.map((marker) => ({
    marker,
    words: normalizeSymbolWords(marker),
  }));

  const window = options.contextWindowWords;
  const occurrenceCountById = new Map<string, number>();
  const occurrences: SymbolOccurrence[] = rawOccurrences.map((raw) => {
    const { line } = raw;
    const start = raw.tokenIndex;
    const end = start + raw.spanWords - 1;
    const company: SymbolToken[] = [];
    for (
      let i = Math.max(0, start - window);
      i <= Math.min(line.tokens.length - 1, end + window);
      i++
    ) {
      if (i >= start && i <= end) continue;
      company.push(line.tokens[i]);
    }
    const glossMarkers: string[] = [];
    for (const gloss of glossForms) {
      for (
        let i = Math.max(0, start - window);
        i <= end + window && i + gloss.words.length <= line.tokens.length;
        i++
      ) {
        if (
          gloss.words.every(
            (word, offset) => line.tokens[i + offset].normalized === word,
          ) &&
          !glossMarkers.includes(gloss.marker)
        ) {
          glossMarkers.push(gloss.marker);
        }
      }
    }
    const abstractWords: string[] = [];
    const stateHits: SymbolStateHit[] = [];
    for (const token of company) {
      if (
        basesMeet(token.bases, abstractBases) &&
        !abstractWords.includes(token.normalized)
      ) {
        abstractWords.push(token.normalized);
      }
      const groupIds = new Set<SymbolStateGroupId>();
      for (const base of token.bases) {
        for (const groupId of stateGroupsByBase.get(base) ?? []) {
          groupIds.add(groupId);
        }
      }
      for (const groupId of SYMBOL_STATE_GROUP_IDS) {
        if (
          groupIds.has(groupId) &&
          !stateHits.some(
            (hit) => hit.groupId === groupId && hit.word === token.normalized,
          )
        ) {
          stateHits.push({
            groupId,
            word: token.normalized,
            displayWord: token.text,
          });
        }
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
    const cueIds: SymbolCueId[] = [];
    if (glossMarkers.length > 0) cueIds.push("explicit-gloss");
    if (abstractWords.length > 0) cueIds.push("abstract-company");
    if (stateHits.length > 0) cueIds.push("state-company");
    if (negationWords.length > 0) cueIds.push("negated");
    const before = line.tokens[start - 1];
    if (before && (before.normalized === "o" || before.normalized === "oh")) {
      cueIds.push("addressed");
    }
    if (possessiveWords.length > 0) cueIds.push("possessive-company");
    if (line.tokens[start].capitalized && start > 0) {
      cueIds.push("capitalized");
    }
    if (start === 0) cueIds.push("line-opening");
    if (end === line.tokens.length - 1) cueIds.push("line-closing");
    if (
      (lineSymbolCounts.get(`${raw.entry.id}@${line.writtenIndex}`) ?? 0) > 1
    ) {
      cueIds.push("repeated-in-line");
    }
    if (line.question) cueIds.push("question-line");

    const contextKind: SymbolContextKind = cueIds.includes("explicit-gloss")
      ? "explicitly-glossed"
      : cueIds.some((cueId) => SYMBOL_CHARGING_CUE_IDS.includes(cueId))
        ? "charged-company"
        : "plain-company";

    const occurrenceIndex = occurrenceCountById.get(raw.entry.id) ?? 0;
    occurrenceCountById.set(raw.entry.id, occurrenceIndex + 1);
    return {
      symbolId: raw.entry.id,
      occurrenceIndex,
      writtenIndex: line.writtenIndex,
      lineIndex: line.lineIndex,
      tokenIndex: start,
      spanWords: raw.spanWords,
      // The exact wording as written, normalized: "ashes" stands
      // beside "ash" in the form counts rather than inside it.
      form: line.tokens
        .slice(start, end + 1)
        .map((token) => token.normalized)
        .join(" "),
      displayForm: line.tokens
        .slice(start, end + 1)
        .map((token) => token.text)
        .join(" "),
      lineText: line.text,
      stanzaIndex: line.stanzaIndex,
      voice: line.voice,
      section: line.section,
      cueIds,
      contextKind,
      glossMarkers,
      abstractWords,
      stateHits,
      negationWords,
      possessiveWords,
    };
  });

  const occurrencesById = new Map<string, SymbolOccurrence[]>();
  for (const occurrence of occurrences) {
    const existing = occurrencesById.get(occurrence.symbolId);
    if (existing) existing.push(occurrence);
    else occurrencesById.set(occurrence.symbolId, [occurrence]);
  }

  return {
    lines,
    omittedWrittenLineCount,
    omittedWordCount,
    stanzaCount: stanzaTotals.size,
    wordCount: lines.reduce((sum, line) => sum + line.tokens.length, 0),
    options,
    entries,
    customSymbolCount,
    excludedSymbolCount,
    declared,
    omittedDeclaredCount,
    occurrences,
    occurrencesById,
    notes,
  };
}

/* ------------------------------------------------------------------ */
/* Shared statistics                                                   */
/* ------------------------------------------------------------------ */

export interface SymbolGapStats {
  count: number;
  mean: number | null;
  median: number | null;
  min: number | null;
  max: number | null;
}

function gapStats(values: readonly number[]): SymbolGapStats {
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

export interface SymbolLabelCount {
  /** Label as written; null gathers the unlabelled lines. */
  label: string | null;
  count: number;
}

/** Label counts in first-appearance order, unlabelled last. */
function labelCounts(
  labels: readonly (string | null)[],
): SymbolLabelCount[] {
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

export type SymbolThirdId = "beginning" | "middle" | "end";

export const SYMBOL_THIRD_IDS: readonly SymbolThirdId[] = [
  "beginning",
  "middle",
  "end",
];

function thirdOf(writtenIndex: number, lineCount: number): SymbolThirdId {
  if (lineCount <= 0) return "beginning";
  const position = Math.floor((writtenIndex * 3) / lineCount);
  return SYMBOL_THIRD_IDS[Math.min(2, Math.max(0, position))];
}

export interface SymbolThirdCount {
  third: SymbolThirdId;
  count: number;
  /** Share of this symbol's occurrences, 0–1. */
  shareOfOccurrences: number;
}

function thirdCounts(
  writtenIndexes: readonly number[],
  lineCount: number,
): SymbolThirdCount[] {
  return SYMBOL_THIRD_IDS.map((third) => {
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

function distinctInOrder(values: readonly string[]): string[] {
  const out: string[] = [];
  for (const value of values) {
    if (!out.includes(value)) out.push(value);
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 1. Symbol inventory                                                 */
/* ------------------------------------------------------------------ */

export type SymbolCandidateReason =
  | "returning"
  | "glossed-single"
  | "returning-and-glossed";

export interface SymbolFormCount {
  form: string;
  count: number;
  writtenIndexes: readonly number[];
}

export interface SymbolSummary {
  id: string;
  name: string;
  family: SymbolFamilyId;
  origin: SymbolOrigin;
  /** Wordings read for this symbol, as stated in the catalog. */
  forms: readonly string[];
  associations: readonly string[];
  counterReadings: readonly string[];
  count: number;
  returnCount: number;
  formCounts: readonly SymbolFormCount[];
  formCount: number;
  omittedFormCount: number;
  writtenIndexes: readonly number[];
  lineCount: number;
  lineShare: number;
  stanzaIndexes: readonly number[];
  stanzaCount: number;
  stanzaShare: number;
  thirds: readonly SymbolThirdCount[];
  firstPositionShare: number;
  lastPositionShare: number;
  spanLines: number;
  perHundredWords: number;
  glossedCount: number;
  chargedCount: number;
  plainCount: number;
  /** Abstract words found in this symbol's company, written order. */
  abstractCompanyWords: readonly string[];
  /** State groups found in this symbol's company, catalog order. */
  stateGroupIds: readonly SymbolStateGroupId[];
  candidate: boolean;
  candidateReason: SymbolCandidateReason | null;
  capitalizedCount: number;
  lineOpeningCount: number;
  lineClosingCount: number;
}

export interface SymbolFamilyCount {
  family: SymbolFamilyId;
  /** Present symbols from this family. */
  symbolCount: number;
  /** Occurrences of those symbols. */
  occurrenceCount: number;
  /** Share of all symbol occurrences, 0–1. */
  occurrenceShare: number;
  symbolIds: readonly string[];
}

export interface SymbolInventoryResult {
  writtenLineCount: number;
  stanzaCount: number;
  wordCount: number;
  omittedWrittenLineCount: number;
  omittedWordCount: number;
  minOccurrences: number;
  contextWindowWords: number;
  /** Symbols in the resolved catalog, writer-added included. */
  catalogSymbolCount: number;
  customSymbolCount: number;
  excludedSymbolCount: number;
  presentCount: number;
  presentSymbols: readonly SymbolSummary[];
  omittedPresentCount: number;
  candidateCount: number;
  candidates: readonly SymbolSummary[];
  omittedCandidateCount: number;
  /** Present symbols that neither return nor arrive glossed. */
  singleCount: number;
  singleIds: readonly string[];
  symbolOccurrenceCount: number;
  candidateOccurrenceCount: number;
  linesWithSymbol: number;
  linesWithSymbolShare: number;
  linesWithCandidate: number;
  linesWithCandidateShare: number;
  mostReturns: number;
  mostReturnedIds: readonly string[];
  familyCounts: readonly SymbolFamilyCount[];
  notes: readonly string[];
}

interface SymbolInternal {
  entry: SymbolCatalogEntry;
  occurrences: readonly SymbolOccurrence[];
  summary: SymbolSummary;
}

function buildSymbols(parsed: ParsedInput): SymbolInternal[] {
  const lineCount = parsed.lines.length;
  const internals: SymbolInternal[] = [];
  for (const entry of parsed.entries) {
    const occurrences = parsed.occurrencesById.get(entry.id) ?? [];
    if (occurrences.length === 0) continue;
    const writtenIndexes = occurrences.map((occ) => occ.writtenIndex);
    const distinctLines = [...new Set(writtenIndexes)];
    const stanzaIndexes = occurrences.map((occ) => occ.stanzaIndex);
    const distinctStanzas = [...new Set(stanzaIndexes)];
    const formMap = new Map<string, number[]>();
    for (const occ of occurrences) {
      const existing = formMap.get(occ.form);
      if (existing) existing.push(occ.writtenIndex);
      else formMap.set(occ.form, [occ.writtenIndex]);
    }
    const formCounts = [...formMap.entries()]
      .map(([form, indexes]) => ({
        form,
        count: indexes.length,
        writtenIndexes: indexes,
      }))
      .sort(
        (a, b) =>
          b.count - a.count ||
          a.writtenIndexes[0] - b.writtenIndexes[0] ||
          a.form.localeCompare(b.form),
      );
    const glossedCount = occurrences.filter(
      (occ) => occ.contextKind === "explicitly-glossed",
    ).length;
    const returning = occurrences.length >= parsed.options.minOccurrences;
    const candidate = returning || glossedCount > 0;
    const stateGroupIds = SYMBOL_STATE_GROUP_IDS.filter((groupId) =>
      occurrences.some((occ) =>
        occ.stateHits.some((hit) => hit.groupId === groupId),
      ),
    );
    const summary: SymbolSummary = {
      id: entry.id,
      name: entry.name,
      family: entry.family,
      origin: entry.origin,
      forms: entry.forms,
      associations: entry.associations,
      counterReadings: entry.counterReadings,
      count: occurrences.length,
      returnCount: Math.max(0, occurrences.length - 1),
      formCounts: formCounts.slice(0, MAX_SYMBOL_FORMS_LISTED),
      formCount: formCounts.length,
      omittedFormCount: Math.max(
        0,
        formCounts.length - MAX_SYMBOL_FORMS_LISTED,
      ),
      writtenIndexes,
      lineCount: distinctLines.length,
      lineShare: share(distinctLines.length, lineCount),
      stanzaIndexes,
      stanzaCount: distinctStanzas.length,
      stanzaShare: share(distinctStanzas.length, parsed.stanzaCount),
      thirds: thirdCounts(writtenIndexes, lineCount),
      firstPositionShare: positionShare(writtenIndexes[0], lineCount),
      lastPositionShare: positionShare(
        writtenIndexes[writtenIndexes.length - 1],
        lineCount,
      ),
      spanLines:
        writtenIndexes[writtenIndexes.length - 1] - writtenIndexes[0] + 1,
      perHundredWords:
        parsed.wordCount === 0
          ? 0
          : round4((occurrences.length / parsed.wordCount) * 100),
      glossedCount,
      chargedCount: occurrences.filter(
        (occ) => occ.contextKind === "charged-company",
      ).length,
      plainCount: occurrences.filter(
        (occ) => occ.contextKind === "plain-company",
      ).length,
      abstractCompanyWords: distinctInOrder(
        occurrences.flatMap((occ) => [...occ.abstractWords]),
      ),
      stateGroupIds,
      candidate,
      candidateReason: !candidate
        ? null
        : returning && glossedCount > 0
          ? "returning-and-glossed"
          : returning
            ? "returning"
            : "glossed-single",
      capitalizedCount: occurrences.filter((occ) =>
        occ.cueIds.includes("capitalized"),
      ).length,
      lineOpeningCount: occurrences.filter((occ) =>
        occ.cueIds.includes("line-opening"),
      ).length,
      lineClosingCount: occurrences.filter((occ) =>
        occ.cueIds.includes("line-closing"),
      ).length,
    };
    internals.push({ entry, occurrences, summary });
  }
  internals.sort(
    (a, b) =>
      b.summary.count - a.summary.count ||
      a.occurrences[0].writtenIndex - b.occurrences[0].writtenIndex ||
      a.occurrences[0].tokenIndex - b.occurrences[0].tokenIndex ||
      a.summary.name.localeCompare(b.summary.name),
  );
  return internals;
}

function candidatesOf(
  symbols: readonly SymbolInternal[],
): SymbolInternal[] {
  return symbols.filter((symbol) => symbol.summary.candidate);
}

function inventoryResult(
  parsed: ParsedInput,
  symbols: readonly SymbolInternal[],
): SymbolInventoryResult {
  const candidates = candidatesOf(symbols);
  const singles = symbols.filter((symbol) => !symbol.summary.candidate);
  const linesWithSymbol = new Set(
    parsed.occurrences.map((occ) => occ.writtenIndex),
  ).size;
  const candidateIds = new Set(candidates.map((symbol) => symbol.entry.id));
  const linesWithCandidate = new Set(
    parsed.occurrences
      .filter((occ) => candidateIds.has(occ.symbolId))
      .map((occ) => occ.writtenIndex),
  ).size;
  const mostReturns =
    symbols.length === 0
      ? 0
      : Math.max(...symbols.map((symbol) => symbol.summary.count));
  const familyCounts: SymbolFamilyCount[] = SYMBOL_FAMILY_IDS.flatMap(
    (familyId) => {
      const members = symbols.filter(
        (symbol) => symbol.entry.family === familyId,
      );
      if (members.length === 0) return [];
      const occurrenceCount = members.reduce(
        (sum, symbol) => sum + symbol.summary.count,
        0,
      );
      return [
        {
          family: familyId,
          symbolCount: members.length,
          occurrenceCount,
          occurrenceShare: share(
            occurrenceCount,
            parsed.occurrences.length,
          ),
          symbolIds: members.map((symbol) => symbol.entry.id),
        },
      ];
    },
  );
  const notes: string[] = [...parsed.notes];
  if (parsed.lines.length > 0 && symbols.length === 0) {
    notes.push(
      "No catalog symbol stands in the written lines. The catalog is a starting vocabulary: a charged thing it does not know — a trade's tool, a family's object — joins the reading when the writer adds it, and a symbol carried by a picture never named stays invisible here.",
    );
  }
  if (singles.length > 0) {
    notes.push(
      `${singles.length} present ${plural(singles.length, "symbol")} ${singles.length === 1 ? "appears" : "appear"} without returning the stated ${parsed.options.minOccurrences} times and without an explicit gloss: ${singles.map((symbol) => symbol.entry.id).join(", ")}. A single plain appearance can still carry a piece; it is listed in the inventory and left out of the candidate readings.`,
    );
  }
  const glossedSingles = candidates.filter(
    (symbol) => symbol.summary.candidateReason === "glossed-single",
  );
  if (glossedSingles.length > 0) {
    notes.push(
      `${glossedSingles.map((symbol) => `"${symbol.entry.id}"`).join(", ")} ${glossedSingles.length === 1 ? "reads" : "read"} as a candidate on a single explicitly glossed appearance rather than on return.`,
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    stanzaCount: parsed.stanzaCount,
    wordCount: parsed.wordCount,
    omittedWrittenLineCount: parsed.omittedWrittenLineCount,
    omittedWordCount: parsed.omittedWordCount,
    minOccurrences: parsed.options.minOccurrences,
    contextWindowWords: parsed.options.contextWindowWords,
    catalogSymbolCount: parsed.entries.length,
    customSymbolCount: parsed.customSymbolCount,
    excludedSymbolCount: parsed.excludedSymbolCount,
    presentCount: symbols.length,
    presentSymbols: symbols
      .slice(0, MAX_SYMBOLS_LISTED)
      .map((symbol) => symbol.summary),
    omittedPresentCount: Math.max(0, symbols.length - MAX_SYMBOLS_LISTED),
    candidateCount: candidates.length,
    candidates: candidates
      .slice(0, MAX_SYMBOL_CANDIDATES_LISTED)
      .map((symbol) => symbol.summary),
    omittedCandidateCount: Math.max(
      0,
      candidates.length - MAX_SYMBOL_CANDIDATES_LISTED,
    ),
    singleCount: singles.length,
    singleIds: singles
      .slice(0, MAX_SYMBOLS_LISTED)
      .map((symbol) => symbol.entry.id),
    symbolOccurrenceCount: parsed.occurrences.length,
    candidateOccurrenceCount: candidates.reduce(
      (sum, symbol) => sum + symbol.summary.count,
      0,
    ),
    linesWithSymbol,
    linesWithSymbolShare: share(linesWithSymbol, parsed.lines.length),
    linesWithCandidate,
    linesWithCandidateShare: share(linesWithCandidate, parsed.lines.length),
    mostReturns,
    mostReturnedIds: symbols
      .filter((symbol) => symbol.summary.count === mostReturns)
      .map((symbol) => symbol.entry.id),
    familyCounts,
    notes,
  };
}

export function analyzeSymbolInventory(
  input: SymbolDepthTextInput,
): SymbolInventoryResult {
  const parsed = parseInput(input);
  return inventoryResult(parsed, buildSymbols(parsed));
}

/* ------------------------------------------------------------------ */
/* 2. Charged contexts                                                 */
/* ------------------------------------------------------------------ */

export interface SymbolContextReading {
  id: string;
  name: string;
  count: number;
  occurrences: readonly SymbolOccurrence[];
  omittedOccurrenceCount: number;
  glossedCount: number;
  chargedCount: number;
  plainCount: number;
  glossedShare: number;
  chargedShare: number;
  plainShare: number;
  /** Context kinds in occurrence order. */
  contextKindSequence: readonly SymbolContextKind[];
}

export interface SymbolCueCount {
  cueId: SymbolCueId;
  /** Candidate occurrences carrying this cue. */
  count: number;
  occurrenceShare: number;
}

export interface SymbolGlossedOccurrence {
  symbolId: string;
  writtenIndex: number;
  lineText: string;
  glossMarkers: readonly string[];
  abstractWords: readonly string[];
}

export interface SymbolContextsResult {
  writtenLineCount: number;
  contextWindowWords: number;
  minOccurrences: number;
  candidateCount: number;
  symbols: readonly SymbolContextReading[];
  omittedCandidateCount: number;
  candidateOccurrenceCount: number;
  glossedCount: number;
  chargedCount: number;
  plainCount: number;
  glossedShare: number;
  chargedShare: number;
  plainShare: number;
  cueCounts: readonly SymbolCueCount[];
  glossedOccurrences: readonly SymbolGlossedOccurrence[];
  omittedGlossedCount: number;
  notes: readonly string[];
}

function contextsResult(
  parsed: ParsedInput,
  symbols: readonly SymbolInternal[],
): SymbolContextsResult {
  const candidates = candidatesOf(symbols);
  const readings: SymbolContextReading[] = candidates.map((symbol) => ({
    id: symbol.entry.id,
    name: symbol.entry.name,
    count: symbol.summary.count,
    occurrences: symbol.occurrences.slice(
      0,
      MAX_SYMBOL_OCCURRENCES_LISTED,
    ),
    omittedOccurrenceCount: Math.max(
      0,
      symbol.occurrences.length - MAX_SYMBOL_OCCURRENCES_LISTED,
    ),
    glossedCount: symbol.summary.glossedCount,
    chargedCount: symbol.summary.chargedCount,
    plainCount: symbol.summary.plainCount,
    glossedShare: share(symbol.summary.glossedCount, symbol.summary.count),
    chargedShare: share(symbol.summary.chargedCount, symbol.summary.count),
    plainShare: share(symbol.summary.plainCount, symbol.summary.count),
    contextKindSequence: symbol.occurrences.map(
      (occ) => occ.contextKind,
    ),
  }));
  const candidateOccurrences = candidates.flatMap((symbol) => [
    ...symbol.occurrences,
  ]);
  const total = candidateOccurrences.length;
  const glossed = candidateOccurrences.filter(
    (occ) => occ.contextKind === "explicitly-glossed",
  );
  const chargedCount = candidateOccurrences.filter(
    (occ) => occ.contextKind === "charged-company",
  ).length;
  const plainCount = candidateOccurrences.filter(
    (occ) => occ.contextKind === "plain-company",
  ).length;
  const notes: string[] = [...parsed.notes];
  if (candidates.length === 0 && parsed.lines.length > 0) {
    notes.push(
      "No symbol returns the stated number of times or arrives glossed, so there are no candidate occurrences to read for charge. Single plain appearances stand in the inventory.",
    );
  } else if (candidates.length > 0) {
    notes.push(
      `Company is the words within ${parsed.options.contextWindowWords} ${plural(parsed.options.contextWindowWords, "word")} of an occurrence inside its own line. Cues describe framing, not meaning: a gloss can be a character's reading, and a plain-company occurrence can carry the piece.`,
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    contextWindowWords: parsed.options.contextWindowWords,
    minOccurrences: parsed.options.minOccurrences,
    candidateCount: candidates.length,
    symbols: readings.slice(0, MAX_SYMBOL_CANDIDATES_LISTED),
    omittedCandidateCount: Math.max(
      0,
      candidates.length - MAX_SYMBOL_CANDIDATES_LISTED,
    ),
    candidateOccurrenceCount: total,
    glossedCount: glossed.length,
    chargedCount,
    plainCount,
    glossedShare: share(glossed.length, total),
    chargedShare: share(chargedCount, total),
    plainShare: share(plainCount, total),
    cueCounts: SYMBOL_CUE_IDS.map((cueId) => {
      const count = candidateOccurrences.filter((occ) =>
        occ.cueIds.includes(cueId),
      ).length;
      return { cueId, count, occurrenceShare: share(count, total) };
    }),
    glossedOccurrences: glossed
      .slice(0, MAX_SYMBOL_OCCURRENCES_LISTED)
      .map((occ) => ({
        symbolId: occ.symbolId,
        writtenIndex: occ.writtenIndex,
        lineText: occ.lineText,
        glossMarkers: occ.glossMarkers,
        abstractWords: occ.abstractWords,
      })),
    omittedGlossedCount: Math.max(
      0,
      glossed.length - MAX_SYMBOL_OCCURRENCES_LISTED,
    ),
    notes,
  };
}

export function analyzeSymbolContexts(
  input: SymbolDepthTextInput,
): SymbolContextsResult {
  const parsed = parseInput(input);
  return contextsResult(parsed, buildSymbols(parsed));
}

/* ------------------------------------------------------------------ */
/* 3. Declared meanings                                                */
/* ------------------------------------------------------------------ */

export interface DeclaredSymbolOccurrence {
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
  /** Declared meanings whose wording stands near this occurrence. */
  nearMeanings: readonly string[];
}

export interface DeclaredMeaningReading {
  meaning: string;
  /** Occurrences with this meaning's wording in company. */
  nearOccurrenceCount: number;
  nearWrittenIndexes: readonly number[];
  /** Written lines carrying this meaning's wording anywhere. */
  lineCountWithMeaning: number;
  /** Of those, lines with no occurrence of the declared symbol. */
  linesWithMeaningWithoutSymbol: number;
  firstNearWrittenIndex: number | null;
  lastNearWrittenIndex: number | null;
}

export interface DeclaredSymbolReading {
  name: string;
  /** Catalog or writer-added symbol this declaration links to. */
  catalogId: string | null;
  forms: readonly string[];
  meanings: readonly string[];
  omittedFormCount: number;
  omittedMeaningCount: number;
  present: boolean;
  count: number;
  occurrences: readonly DeclaredSymbolOccurrence[];
  omittedOccurrenceCount: number;
  formCounts: readonly SymbolFormCount[];
  writtenIndexes: readonly number[];
  thirds: readonly SymbolThirdCount[];
  meaningReadings: readonly DeclaredMeaningReading[];
  meaningsNearCount: number;
  meaningsNeverNear: readonly string[];
  /** Meanings near the first half of occurrences. */
  firstHalfMeanings: readonly string[];
  /** Meanings near the second half of occurrences. */
  secondHalfMeanings: readonly string[];
  /** Meanings near the second half that the first half never held. */
  addedMeanings: readonly string[];
  /** Meanings near the first half that the second half set aside. */
  setAsideMeanings: readonly string[];
  /** Conventional associations of the linked symbol, where one links. */
  conventionalAssociations: readonly string[];
  conventionalCounterReadings: readonly string[];
  /**
   * Content words shared between the declared meanings and the
   * linked symbol's conventional associations and counter-readings.
   */
  associationOverlapWords: readonly string[];
}

export interface DeclaredSymbolsResult {
  writtenLineCount: number;
  contextWindowWords: number;
  declaredCount: number;
  omittedDeclaredCount: number;
  declared: readonly DeclaredSymbolReading[];
  omittedDeclaredListingCount: number;
  presentDeclaredCount: number;
  absentNames: readonly string[];
  candidateCount: number;
  /** Candidates linked from at least one declaration. */
  declaredCandidateIds: readonly string[];
  /** Candidates no declaration names, in candidate listing order. */
  undeclaredCandidateIds: readonly string[];
  undeclaredCandidateCount: number;
  notes: readonly string[];
}

function declaredCatalogLink(
  parsed: ParsedInput,
  declared: DeclaredSymbol,
): SymbolCatalogEntry | null {
  const slug = symbolIdForName(declared.name);
  const nameKey = normalizeSymbolWords(declared.name).join(" ");
  for (const entry of parsed.entries) {
    if (entry.id === slug) return entry;
    if (normalizeSymbolWords(entry.name).join(" ") === nameKey) {
      return entry;
    }
  }
  // A declaration naming the thing inside a longer wording
  // ("brass key", "silver bell") links to that catalog symbol,
  // while its appearances are still read at the stated wording.
  const declaredWords = distinctInOrder(
    declared.forms.flatMap((form) => [...form]),
  );
  for (const entry of parsed.entries) {
    for (const form of entry.forms) {
      const formWords = normalizeSymbolWords(form);
      if (formWords.length !== 1) continue;
      const formBases = new Set(
        symbolWordBases(formWords[0]).filter((base) => base.length >= 3),
      );
      if (
        declaredWords.some((word) =>
          basesMeet(symbolWordBases(word), formBases),
        )
      ) {
        return entry;
      }
    }
  }
  return null;
}

interface MeaningMatch {
  writtenIndex: number;
  tokenIndex: number;
}

function meaningMatches(
  parsed: ParsedInput,
  meaningWords: readonly string[],
): MeaningMatch[] {
  const matches: MeaningMatch[] = [];
  const singleBases =
    meaningWords.length === 1
      ? new Set(
          symbolWordBases(meaningWords[0]).filter(
            (base) => base.length >= 3,
          ),
        )
      : null;
  for (const line of parsed.lines) {
    for (let i = 0; i + meaningWords.length <= line.tokens.length; i++) {
      const hit =
        singleBases !== null
          ? basesMeet(line.tokens[i].bases, singleBases)
          : meaningWords.every(
              (word, offset) =>
                line.tokens[i + offset].normalized === word,
            );
      if (hit) matches.push({ writtenIndex: line.writtenIndex, tokenIndex: i });
    }
  }
  return matches;
}

function declaredResult(
  parsed: ParsedInput,
  symbols: readonly SymbolInternal[],
): DeclaredSymbolsResult {
  const window = parsed.options.contextWindowWords;
  const meaningMatchCache = new Map<string, MeaningMatch[]>();
  const cachedMeaningMatches = (
    words: readonly string[],
  ): MeaningMatch[] => {
    const key = words.join(" ");
    const cached = meaningMatchCache.get(key);
    if (cached) return cached;
    const matches = meaningMatches(parsed, words);
    meaningMatchCache.set(key, matches);
    return matches;
  };
  const readings: DeclaredSymbolReading[] = parsed.declared.map(
    (declared) => {
      interface RawDeclared {
        line: SymbolWrittenLine;
        tokenIndex: number;
        spanWords: number;
        form: string;
      }
      const rawOccurrences: RawDeclared[] = [];
      const formsByLength = declared.forms
        .map((words, index) => ({ words, text: declared.formTexts[index] }))
        .sort((a, b) => b.words.length - a.words.length);
      for (const line of parsed.lines) {
        let index = 0;
        while (index < line.tokens.length) {
          const hit = formsByLength.find(
            (form) =>
              index + form.words.length <= line.tokens.length &&
              form.words.every(
                (word, offset) =>
                  line.tokens[index + offset].normalized === word,
              ),
          );
          if (!hit) {
            index++;
            continue;
          }
          rawOccurrences.push({
            line,
            tokenIndex: index,
            spanWords: hit.words.length,
            form: hit.text,
          });
          index += hit.words.length;
        }
      }

      const matchesByMeaning = declared.meaningForms.map((words) => cachedMeaningMatches(words));
      const nearMeaningsOf = (raw: RawDeclared): string[] => {
        const near: string[] = [];
        declared.meanings.forEach((meaning, meaningIndex) => {
          const start = raw.tokenIndex;
          const end = start + raw.spanWords - 1;
          const hit = matchesByMeaning[meaningIndex].some(
            (match) =>
              match.writtenIndex === raw.line.writtenIndex &&
              match.tokenIndex >= start - window &&
              match.tokenIndex <= end + window,
          );
          if (hit) near.push(meaning);
        });
        return near;
      };

      const occurrences: DeclaredSymbolOccurrence[] = rawOccurrences.map(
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
          nearMeanings: nearMeaningsOf(raw),
        }),
      );
      const occurrenceLines = new Set(
        occurrences.map((occ) => occ.writtenIndex),
      );
      const meaningReadings: DeclaredMeaningReading[] =
        declared.meanings.map((meaning, meaningIndex) => {
          const near = occurrences.filter((occ) =>
            occ.nearMeanings.includes(meaning),
          );
          const meaningLines = new Set(
            matchesByMeaning[meaningIndex].map(
              (match) => match.writtenIndex,
            ),
          );
          return {
            meaning,
            nearOccurrenceCount: near.length,
            nearWrittenIndexes: near.map((occ) => occ.writtenIndex),
            lineCountWithMeaning: meaningLines.size,
            linesWithMeaningWithoutSymbol: [...meaningLines].filter(
              (index) => !occurrenceLines.has(index),
            ).length,
            firstNearWrittenIndex:
              near.length === 0 ? null : near[0].writtenIndex,
            lastNearWrittenIndex:
              near.length === 0
                ? null
                : near[near.length - 1].writtenIndex,
          };
        });

      const half = Math.floor(occurrences.length / 2);
      const firstHalfMeanings = distinctInOrder(
        occurrences.slice(0, half).flatMap((occ) => [...occ.nearMeanings]),
      );
      const secondHalfMeanings = distinctInOrder(
        occurrences.slice(half).flatMap((occ) => [...occ.nearMeanings]),
      );

      const linked = declaredCatalogLink(parsed, declared);
      const associationWords = new Set(
        [
          ...(linked?.associations ?? []),
          ...(linked?.counterReadings ?? []),
        ]
          .flatMap((text) => normalizeSymbolWords(text))
          .filter((word) => word.length >= 3 && !isMotifStopWord(word)),
      );
      const associationOverlapWords = distinctInOrder(
        declared.meaningForms
          .flatMap((words) => [...words])
          .filter(
            (word) =>
              word.length >= 3 &&
              !isMotifStopWord(word) &&
              associationWords.has(word),
          ),
      );

      const formMap = new Map<string, number[]>();
      for (const occ of occurrences) {
        const existing = formMap.get(occ.form);
        if (existing) existing.push(occ.writtenIndex);
        else formMap.set(occ.form, [occ.writtenIndex]);
      }
      const writtenIndexes = occurrences.map((occ) => occ.writtenIndex);
      return {
        name: declared.name,
        catalogId: linked?.id ?? null,
        forms: declared.formTexts,
        meanings: declared.meanings,
        omittedFormCount: declared.omittedFormCount,
        omittedMeaningCount: declared.omittedMeaningCount,
        present: occurrences.length > 0,
        count: occurrences.length,
        occurrences: occurrences.slice(0, MAX_SYMBOL_OCCURRENCES_LISTED),
        omittedOccurrenceCount: Math.max(
          0,
          occurrences.length - MAX_SYMBOL_OCCURRENCES_LISTED,
        ),
        formCounts: [...formMap.entries()]
          .map(([form, indexes]) => ({
            form,
            count: indexes.length,
            writtenIndexes: indexes,
          }))
          .sort(
            (a, b) =>
              b.count - a.count ||
              a.writtenIndexes[0] - b.writtenIndexes[0] ||
              a.form.localeCompare(b.form),
          )
          .slice(0, MAX_SYMBOL_FORMS_LISTED),
        writtenIndexes,
        thirds: thirdCounts(writtenIndexes, parsed.lines.length),
        meaningReadings,
        meaningsNearCount: meaningReadings.filter(
          (reading) => reading.nearOccurrenceCount > 0,
        ).length,
        meaningsNeverNear: meaningReadings
          .filter((reading) => reading.nearOccurrenceCount === 0)
          .map((reading) => reading.meaning),
        firstHalfMeanings,
        secondHalfMeanings,
        addedMeanings: secondHalfMeanings.filter(
          (meaning) => !firstHalfMeanings.includes(meaning),
        ),
        setAsideMeanings: firstHalfMeanings.filter(
          (meaning) => !secondHalfMeanings.includes(meaning),
        ),
        conventionalAssociations: linked?.associations ?? [],
        conventionalCounterReadings: linked?.counterReadings ?? [],
        associationOverlapWords,
      };
    },
  );

  const candidates = candidatesOf(symbols);
  const linkedIds = new Set(
    readings
      .map((reading) => reading.catalogId)
      .filter((id): id is string => id !== null),
  );
  const declaredCandidateIds = candidates
    .filter((symbol) => linkedIds.has(symbol.entry.id))
    .map((symbol) => symbol.entry.id);
  const undeclaredCandidateIds = candidates
    .filter((symbol) => !linkedIds.has(symbol.entry.id))
    .map((symbol) => symbol.entry.id);
  const absentNames = readings
    .filter((reading) => !reading.present)
    .map((reading) => reading.name);

  const notes: string[] = [...parsed.notes];
  if (parsed.declared.length === 0) {
    notes.push(
      "No symbols are declared, so no stated meanings are read against the page. The catalog associations in the inventory are starting points from some traditions, not the writer's meanings.",
    );
  } else {
    if (absentNames.length > 0) {
      notes.push(
        `Declared and absent at their stated wording: ${absentNames.join(", ")}. The symbol may stand in the piece under another name, which declaring that form would show.`,
      );
    }
    if (undeclaredCandidateIds.length > 0) {
      notes.push(
        `${undeclaredCandidateIds.length} candidate ${plural(undeclaredCandidateIds.length, "symbol")} ${undeclaredCandidateIds.length === 1 ? "is" : "are"} named by no declaration: ${undeclaredCandidateIds.join(", ")}. An undeclared candidate can be a symbol the writer has not listed, or necessary vocabulary returning.`,
      );
    }
    notes.push(
      `A meaning stands near an occurrence when its wording appears within ${window} ${plural(window, "word")} of the occurrence in the same line. Meaning words standing near show the page putting them together; a symbol can stand for something its meaning words never name nearby.`,
    );
  }

  return {
    writtenLineCount: parsed.lines.length,
    contextWindowWords: window,
    declaredCount: parsed.declared.length,
    omittedDeclaredCount: parsed.omittedDeclaredCount,
    declared: readings.slice(0, MAX_SYMBOL_CANDIDATES_LISTED),
    omittedDeclaredListingCount: Math.max(
      0,
      readings.length - MAX_SYMBOL_CANDIDATES_LISTED,
    ),
    presentDeclaredCount: readings.filter((reading) => reading.present)
      .length,
    absentNames,
    candidateCount: candidates.length,
    declaredCandidateIds,
    undeclaredCandidateIds,
    undeclaredCandidateCount: undeclaredCandidateIds.length,
    notes,
  };
}

export function analyzeDeclaredSymbols(
  input: SymbolDepthTextInput,
): DeclaredSymbolsResult {
  const parsed = parseInput(input);
  return declaredResult(parsed, buildSymbols(parsed));
}

/* ------------------------------------------------------------------ */
/* 4. Development and placement                                        */
/* ------------------------------------------------------------------ */

export interface SymbolStateStep {
  occurrenceIndex: number;
  writtenIndex: number;
  contextKind: SymbolContextKind;
  stateGroupIds: readonly SymbolStateGroupId[];
  stateWords: readonly string[];
  abstractWords: readonly string[];
  glossMarkers: readonly string[];
}

export interface SymbolStateGroupCount {
  groupId: SymbolStateGroupId;
  /** Occurrences whose company held this state group. */
  occurrenceCount: number;
  occurrenceShare: number;
  firstWrittenIndex: number;
  lastWrittenIndex: number;
}

export interface SymbolDevelopment {
  id: string;
  name: string;
  count: number;
  writtenIndexes: readonly number[];
  gaps: readonly number[];
  gapStats: SymbolGapStats;
  longestAbsenceLines: number;
  returnsAfterAbsence: number;
  thirds: readonly SymbolThirdCount[];
  stanzaIndexes: readonly number[];
  stanzaCount: number;
  stanzaShare: number;
  coversEveryStanza: boolean;
  frameSymbol: boolean;
  firstPositionShare: number;
  lastPositionShare: number;
  spanLines: number;
  /** Occurrence-by-occurrence state and company, capped in listing. */
  stateSequence: readonly SymbolStateStep[];
  omittedStepCount: number;
  stateGroupCounts: readonly SymbolStateGroupCount[];
  /** State groups at the earliest occurrence carrying a state word. */
  earliestStateGroupIds: readonly SymbolStateGroupId[];
  earliestStateWrittenIndex: number | null;
  /** State groups at the latest occurrence carrying a state word. */
  latestStateGroupIds: readonly SymbolStateGroupId[];
  latestStateWrittenIndex: number | null;
  /**
   * Both an earliest and a latest state stand, at different
   * occurrences, and their state groups differ.
   */
  stateChanged: boolean;
  /** Abstract words beside the first occurrence. */
  firstAbstractWords: readonly string[];
  /** Abstract words beside the last occurrence. */
  lastAbstractWords: readonly string[];
  glossedWrittenIndexes: readonly number[];
  contextKindSequence: readonly SymbolContextKind[];
  voices: readonly SymbolLabelCount[];
  sections: readonly SymbolLabelCount[];
  omittedVoiceCount: number;
  omittedSectionCount: number;
  lineOpeningCount: number;
  lineClosingCount: number;
}

export interface SymbolDevelopmentResult {
  writtenLineCount: number;
  stanzaCount: number;
  contextWindowWords: number;
  minOccurrences: number;
  returnAbsenceLines: number;
  candidateCount: number;
  symbols: readonly SymbolDevelopment[];
  omittedCandidateCount: number;
  notes: readonly string[];
}

function buildDevelopment(
  parsed: ParsedInput,
  symbol: SymbolInternal,
): SymbolDevelopment {
  const occurrences = symbol.occurrences;
  const writtenIndexes = occurrences.map((occ) => occ.writtenIndex);
  const gaps = gapsOf(writtenIndexes);
  const absences = gaps.map((gap) => Math.max(0, gap - 1));
  const stateSequence: SymbolStateStep[] = occurrences.map((occ) => ({
    occurrenceIndex: occ.occurrenceIndex,
    writtenIndex: occ.writtenIndex,
    contextKind: occ.contextKind,
    stateGroupIds: SYMBOL_STATE_GROUP_IDS.filter((groupId) =>
      occ.stateHits.some((hit) => hit.groupId === groupId),
    ),
    stateWords: distinctInOrder(occ.stateHits.map((hit) => hit.word)),
    abstractWords: occ.abstractWords,
    glossMarkers: occ.glossMarkers,
  }));
  const stateGroupCounts: SymbolStateGroupCount[] =
    SYMBOL_STATE_GROUP_IDS.flatMap((groupId) => {
      const holding = occurrences.filter((occ) =>
        occ.stateHits.some((hit) => hit.groupId === groupId),
      );
      if (holding.length === 0) return [];
      return [
        {
          groupId,
          occurrenceCount: holding.length,
          occurrenceShare: share(holding.length, occurrences.length),
          firstWrittenIndex: holding[0].writtenIndex,
          lastWrittenIndex: holding[holding.length - 1].writtenIndex,
        },
      ];
    });
  const withState = stateSequence.filter(
    (step) => step.stateGroupIds.length > 0,
  );
  const earliest = withState[0] ?? null;
  const latest = withState[withState.length - 1] ?? null;
  const stateChanged =
    earliest !== null &&
    latest !== null &&
    earliest.occurrenceIndex !== latest.occurrenceIndex &&
    (earliest.stateGroupIds.length !== latest.stateGroupIds.length ||
      earliest.stateGroupIds.some(
        (groupId) => !latest.stateGroupIds.includes(groupId),
      ));
  const voices = labelCounts(occurrences.map((occ) => occ.voice));
  const sections = labelCounts(occurrences.map((occ) => occ.section));
  const stanzaIndexes = occurrences.map((occ) => occ.stanzaIndex);
  return {
    id: symbol.entry.id,
    name: symbol.entry.name,
    count: occurrences.length,
    writtenIndexes,
    gaps,
    gapStats: gapStats(gaps),
    longestAbsenceLines: absences.length === 0 ? 0 : Math.max(...absences),
    returnsAfterAbsence: absences.filter(
      (absence) => absence >= DEFAULT_SYMBOL_RETURN_ABSENCE_LINES,
    ).length,
    thirds: thirdCounts(writtenIndexes, parsed.lines.length),
    stanzaIndexes,
    stanzaCount: new Set(stanzaIndexes).size,
    stanzaShare: share(new Set(stanzaIndexes).size, parsed.stanzaCount),
    coversEveryStanza:
      parsed.stanzaCount >= 2 &&
      new Set(stanzaIndexes).size === parsed.stanzaCount,
    frameSymbol:
      parsed.lines.length >= 3 &&
      writtenIndexes.includes(0) &&
      writtenIndexes.includes(parsed.lines.length - 1),
    firstPositionShare: symbol.summary.firstPositionShare,
    lastPositionShare: symbol.summary.lastPositionShare,
    spanLines: symbol.summary.spanLines,
    stateSequence: stateSequence.slice(0, MAX_SYMBOL_OCCURRENCES_LISTED),
    omittedStepCount: Math.max(
      0,
      stateSequence.length - MAX_SYMBOL_OCCURRENCES_LISTED,
    ),
    stateGroupCounts,
    earliestStateGroupIds: earliest?.stateGroupIds ?? [],
    earliestStateWrittenIndex: earliest?.writtenIndex ?? null,
    latestStateGroupIds: latest?.stateGroupIds ?? [],
    latestStateWrittenIndex: latest?.writtenIndex ?? null,
    stateChanged,
    firstAbstractWords: occurrences[0]?.abstractWords ?? [],
    lastAbstractWords:
      occurrences[occurrences.length - 1]?.abstractWords ?? [],
    glossedWrittenIndexes: occurrences
      .filter((occ) => occ.contextKind === "explicitly-glossed")
      .map((occ) => occ.writtenIndex),
    contextKindSequence: occurrences.map((occ) => occ.contextKind),
    voices: voices.slice(0, MAX_SYMBOL_GROUPS_LISTED),
    sections: sections.slice(0, MAX_SYMBOL_GROUPS_LISTED),
    omittedVoiceCount: Math.max(0, voices.length - MAX_SYMBOL_GROUPS_LISTED),
    omittedSectionCount: Math.max(
      0,
      sections.length - MAX_SYMBOL_GROUPS_LISTED,
    ),
    lineOpeningCount: symbol.summary.lineOpeningCount,
    lineClosingCount: symbol.summary.lineClosingCount,
  };
}

function developmentResult(
  parsed: ParsedInput,
  symbols: readonly SymbolInternal[],
  developments: readonly SymbolDevelopment[],
): SymbolDevelopmentResult {
  const notes: string[] = [...parsed.notes];
  if (developments.length === 0 && parsed.lines.length > 0) {
    notes.push(
      "No symbol returns the stated number of times or arrives glossed, so no symbol has a career to follow through the piece. Single appearances stand in the inventory.",
    );
  } else if (developments.length > 0) {
    notes.push(
      `State and abstract company are the words within ${parsed.options.contextWindowWords} ${plural(parsed.options.contextWindowWords, "word")} of an occurrence. A state change names the earliest and latest state groups found in company; the condition of the thing on the page is not a verdict on what it stands for.`,
    );
  }
  return {
    writtenLineCount: parsed.lines.length,
    stanzaCount: parsed.stanzaCount,
    contextWindowWords: parsed.options.contextWindowWords,
    minOccurrences: parsed.options.minOccurrences,
    returnAbsenceLines: DEFAULT_SYMBOL_RETURN_ABSENCE_LINES,
    candidateCount: candidatesOf(symbols).length,
    symbols: developments.slice(0, MAX_SYMBOL_CANDIDATES_LISTED),
    omittedCandidateCount: Math.max(
      0,
      developments.length - MAX_SYMBOL_CANDIDATES_LISTED,
    ),
    notes,
  };
}

export function analyzeSymbolDevelopment(
  input: SymbolDepthTextInput,
): SymbolDevelopmentResult {
  const parsed = parseInput(input);
  const symbols = buildSymbols(parsed);
  return developmentResult(
    parsed,
    symbols,
    candidatesOf(symbols).map((symbol) => buildDevelopment(parsed, symbol)),
  );
}

/* ------------------------------------------------------------------ */
/* 5. Symbol system                                                    */
/* ------------------------------------------------------------------ */

export interface SymbolPair {
  firstId: string;
  secondId: string;
  lineMeetingCount: number;
  sharedWrittenIndexes: readonly number[];
  stanzaMeetingCount: number;
  /** Shared lines as a share of the first symbol's lines, 0–1. */
  shareOfFirstLines: number;
  shareOfSecondLines: number;
  /** Authored opposition this pair belongs to, where one pairs them. */
  oppositionId: string | null;
}

export interface SymbolNeverMeetingPair {
  firstId: string;
  secondId: string;
  oppositionId: string | null;
}

export interface SymbolGroup {
  ids: readonly string[];
  size: number;
  /** Written lines holding at least one symbol of the group. */
  lineCount: number;
  /** Candidate pairs inside the group that meet in a line. */
  meetingPairCount: number;
}

export interface SymbolOppositionReading {
  id: string;
  name: string;
  axis: string;
  firstId: string;
  secondId: string;
  firstCount: number;
  secondCount: number;
  bothPresent: boolean;
  lineMeetingCount: number;
  sharedWrittenIndexes: readonly number[];
  /** Smaller count over the pair's total; null when neither stands. */
  balanceShare: number | null;
  firstWrittenIndexes: readonly number[];
  secondWrittenIndexes: readonly number[];
}

export interface SymbolFamilyMeeting {
  firstFamily: SymbolFamilyId;
  secondFamily: SymbolFamilyId;
  lineCount: number;
  sharedWrittenIndexes: readonly number[];
}

export interface SymbolSystemResult {
  writtenLineCount: number;
  candidateCount: number;
  /** Candidates considered for pairs and groups, in listing order. */
  consideredCandidateCount: number;
  omittedNetworkCandidateCount: number;
  pairCount: number;
  meetingPairCount: number;
  pairs: readonly SymbolPair[];
  omittedPairCount: number;
  neverMeetingPairCount: number;
  neverMeetingPairs: readonly SymbolNeverMeetingPair[];
  omittedNeverMeetingCount: number;
  isolatedCandidateIds: readonly string[];
  groups: readonly SymbolGroup[];
  oppositionReadings: readonly SymbolOppositionReading[];
  oppositionPresentCount: number;
  oppositionMeetingCount: number;
  familyMeetings: readonly SymbolFamilyMeeting[];
  familyMeetingCount: number;
  omittedFamilyMeetingCount: number;
  notes: readonly string[];
}

interface SystemInternal {
  result: SymbolSystemResult;
  pairs: readonly SymbolPair[];
  groups: readonly SymbolGroup[];
}

function buildSystem(
  parsed: ParsedInput,
  symbols: readonly SymbolInternal[],
): SystemInternal {
  const candidates = candidatesOf(symbols);
  const considered = candidates.slice(0, MAX_SYMBOL_NETWORK_CANDIDATES);
  const consideredIds = new Set(considered.map((symbol) => symbol.entry.id));
  const byId = new Map(symbols.map((symbol) => [symbol.entry.id, symbol]));

  const oppositionIdFor = (a: string, b: string): string | null =>
    SYMBOL_OPPOSITIONS.find(
      (pair) =>
        (pair.firstId === a && pair.secondId === b) ||
        (pair.firstId === b && pair.secondId === a),
    )?.id ?? null;

  // Meetings counted line by line over the candidates considered.
  const sharedLines = new Map<string, number[]>();
  const pairKey = (a: string, b: string) => `${a}\u0000${b}`;
  const idsByLine = new Map<number, string[]>();
  for (const occ of parsed.occurrences) {
    if (!consideredIds.has(occ.symbolId)) continue;
    const existing = idsByLine.get(occ.writtenIndex);
    if (existing) {
      if (!existing.includes(occ.symbolId)) existing.push(occ.symbolId);
    } else {
      idsByLine.set(occ.writtenIndex, [occ.symbolId]);
    }
  }
  const orderOf = new Map(
    considered.map((symbol, index) => [symbol.entry.id, index]),
  );
  for (const [writtenIndex, ids] of idsByLine) {
    const ordered = [...ids].sort(
      (a, b) => (orderOf.get(a) ?? 0) - (orderOf.get(b) ?? 0),
    );
    for (let i = 0; i < ordered.length; i++) {
      for (let j = i + 1; j < ordered.length; j++) {
        const key = pairKey(ordered[i], ordered[j]);
        const existing = sharedLines.get(key);
        if (existing) existing.push(writtenIndex);
        else sharedLines.set(key, [writtenIndex]);
      }
    }
  }

  const pairs: SymbolPair[] = [];
  const neverMeeting: SymbolNeverMeetingPair[] = [];
  for (let i = 0; i < considered.length; i++) {
    for (let j = i + 1; j < considered.length; j++) {
      const first = considered[i];
      const second = considered[j];
      const shared =
        sharedLines.get(pairKey(first.entry.id, second.entry.id)) ?? [];
      const oppositionId = oppositionIdFor(first.entry.id, second.entry.id);
      if (shared.length === 0) {
        neverMeeting.push({
          firstId: first.entry.id,
          secondId: second.entry.id,
          oppositionId,
        });
        continue;
      }
      const firstStanzas = new Set(
        first.occurrences.map((occ) => occ.stanzaIndex),
      );
      const stanzaMeetingCount = [
        ...new Set(second.occurrences.map((occ) => occ.stanzaIndex)),
      ].filter((stanza) => firstStanzas.has(stanza)).length;
      pairs.push({
        firstId: first.entry.id,
        secondId: second.entry.id,
        lineMeetingCount: shared.length,
        sharedWrittenIndexes: [...shared].sort((a, b) => a - b),
        stanzaMeetingCount,
        shareOfFirstLines: share(shared.length, first.summary.lineCount),
        shareOfSecondLines: share(shared.length, second.summary.lineCount),
        oppositionId,
      });
    }
  }
  pairs.sort(
    (a, b) =>
      b.lineMeetingCount - a.lineMeetingCount ||
      a.sharedWrittenIndexes[0] - b.sharedWrittenIndexes[0] ||
      a.firstId.localeCompare(b.firstId) ||
      a.secondId.localeCompare(b.secondId),
  );

  const meetingIds = new Set<string>();
  for (const pair of pairs) {
    meetingIds.add(pair.firstId);
    meetingIds.add(pair.secondId);
  }
  const isolatedCandidateIds = considered
    .filter((symbol) => !meetingIds.has(symbol.entry.id))
    .map((symbol) => symbol.entry.id);

  // Linked groups under same-line meetings.
  const parent = new Map<string, string>(
    considered.map((symbol) => [symbol.entry.id, symbol.entry.id]),
  );
  const find = (id: string): string => {
    let root = id;
    while (parent.get(root) !== root) root = parent.get(root) as string;
    let current = id;
    while (parent.get(current) !== root) {
      const next = parent.get(current) as string;
      parent.set(current, root);
      current = next;
    }
    return root;
  };
  for (const pair of pairs) {
    const rootA = find(pair.firstId);
    const rootB = find(pair.secondId);
    if (rootA !== rootB) parent.set(rootB, rootA);
  }
  const groupMembers = new Map<string, string[]>();
  for (const symbol of considered) {
    const root = find(symbol.entry.id);
    const existing = groupMembers.get(root);
    if (existing) existing.push(symbol.entry.id);
    else groupMembers.set(root, [symbol.entry.id]);
  }
  const groups: SymbolGroup[] = [...groupMembers.values()]
    .filter((ids) => ids.length >= 2)
    .map((ids) => {
      const idSet = new Set(ids);
      const lineSet = new Set<number>();
      for (const id of ids) {
        for (const occ of byId.get(id)?.occurrences ?? []) {
          lineSet.add(occ.writtenIndex);
        }
      }
      return {
        ids,
        size: ids.length,
        lineCount: lineSet.size,
        meetingPairCount: pairs.filter(
          (pair) => idSet.has(pair.firstId) && idSet.has(pair.secondId),
        ).length,
      };
    })
    .sort(
      (a, b) =>
        b.size - a.size ||
        (orderOf.get(a.ids[0]) ?? 0) - (orderOf.get(b.ids[0]) ?? 0),
    );

  const oppositionReadings: SymbolOppositionReading[] =
    SYMBOL_OPPOSITIONS.map((pair) => {
      const first = byId.get(pair.firstId);
      const second = byId.get(pair.secondId);
      const firstIndexes = first?.summary.writtenIndexes ?? [];
      const secondIndexes = second?.summary.writtenIndexes ?? [];
      const secondLineSet = new Set(secondIndexes);
      const shared = [...new Set(firstIndexes)]
        .filter((index) => secondLineSet.has(index))
        .sort((a, b) => a - b);
      const firstCount = first?.summary.count ?? 0;
      const secondCount = second?.summary.count ?? 0;
      return {
        id: pair.id,
        name: pair.name,
        axis: pair.axis,
        firstId: pair.firstId,
        secondId: pair.secondId,
        firstCount,
        secondCount,
        bothPresent: firstCount > 0 && secondCount > 0,
        lineMeetingCount: shared.length,
        sharedWrittenIndexes: shared,
        balanceShare:
          firstCount + secondCount === 0
            ? null
            : round4(
                Math.min(firstCount, secondCount) /
                  (firstCount + secondCount),
              ),
        firstWrittenIndexes: firstIndexes,
        secondWrittenIndexes: secondIndexes,
      };
    });

  // Family meetings over all present symbols, singles included.
  const familyById = new Map(
    symbols.map((symbol) => [symbol.entry.id, symbol.entry.family]),
  );
  const familiesByLine = new Map<number, SymbolFamilyId[]>();
  for (const occ of parsed.occurrences) {
    const familyId = familyById.get(occ.symbolId);
    if (!familyId) continue;
    const existing = familiesByLine.get(occ.writtenIndex);
    if (existing) {
      if (!existing.includes(familyId)) existing.push(familyId);
    } else {
      familiesByLine.set(occ.writtenIndex, [familyId]);
    }
  }
  const familyShared = new Map<string, number[]>();
  for (const [writtenIndex, familyIds] of familiesByLine) {
    const ordered = [...familyIds].sort(
      (a, b) => SYMBOL_FAMILY_IDS.indexOf(a) - SYMBOL_FAMILY_IDS.indexOf(b),
    );
    for (let i = 0; i < ordered.length; i++) {
      for (let j = i + 1; j < ordered.length; j++) {
        const key = `${ordered[i]}\u0000${ordered[j]}`;
        const existing = familyShared.get(key);
        if (existing) existing.push(writtenIndex);
        else familyShared.set(key, [writtenIndex]);
      }
    }
  }
  const familyMeetings: SymbolFamilyMeeting[] = [...familyShared.entries()]
    .map(([key, indexes]) => {
      const [firstFamily, secondFamily] = key.split(
        "\u0000",
      ) as SymbolFamilyId[];
      return {
        firstFamily,
        secondFamily,
        lineCount: indexes.length,
        sharedWrittenIndexes: [...indexes].sort((a, b) => a - b),
      };
    })
    .sort(
      (a, b) =>
        b.lineCount - a.lineCount ||
        a.sharedWrittenIndexes[0] - b.sharedWrittenIndexes[0] ||
        a.firstFamily.localeCompare(b.firstFamily),
    );

  const notes: string[] = [...parsed.notes];
  if (candidates.length > considered.length) {
    notes.push(
      `Pairs and groups describe the first ${considered.length} candidates in listing order; ${candidates.length - considered.length} further ${plural(candidates.length - considered.length, "candidate")} stand in the inventory and outside the system reading.`,
    );
  }
  if (candidates.length < 2 && parsed.lines.length > 0) {
    notes.push(
      "Fewer than two candidates stand in the piece, so there are no candidate meetings to read. Opposition and family readings still follow every present symbol, singles included.",
    );
  } else if (candidates.length >= 2) {
    notes.push(
      "Meeting in a line is co-presence, not relationship: a catalogue line can gather symbols that never touch in the story, and opposed things can govern a piece from opposite ends without sharing a line.",
    );
  }

  const result: SymbolSystemResult = {
    writtenLineCount: parsed.lines.length,
    candidateCount: candidates.length,
    consideredCandidateCount: considered.length,
    omittedNetworkCandidateCount: candidates.length - considered.length,
    pairCount: pairs.length + neverMeeting.length,
    meetingPairCount: pairs.length,
    pairs: pairs.slice(0, MAX_SYMBOL_PAIRS_LISTED),
    omittedPairCount: Math.max(0, pairs.length - MAX_SYMBOL_PAIRS_LISTED),
    neverMeetingPairCount: neverMeeting.length,
    neverMeetingPairs: neverMeeting.slice(0, MAX_SYMBOL_PAIRS_LISTED),
    omittedNeverMeetingCount: Math.max(
      0,
      neverMeeting.length - MAX_SYMBOL_PAIRS_LISTED,
    ),
    isolatedCandidateIds,
    groups,
    oppositionReadings,
    oppositionPresentCount: oppositionReadings.filter(
      (reading) => reading.bothPresent,
    ).length,
    oppositionMeetingCount: oppositionReadings.filter(
      (reading) => reading.lineMeetingCount > 0,
    ).length,
    familyMeetings: familyMeetings.slice(0, MAX_SYMBOL_PAIRS_LISTED),
    familyMeetingCount: familyMeetings.length,
    omittedFamilyMeetingCount: Math.max(
      0,
      familyMeetings.length - MAX_SYMBOL_PAIRS_LISTED,
    ),
    notes,
  };
  return { result, pairs, groups };
}

export function analyzeSymbolSystem(
  input: SymbolDepthTextInput,
): SymbolSystemResult {
  const parsed = parseInput(input);
  return buildSystem(parsed, buildSymbols(parsed)).result;
}

/* ------------------------------------------------------------------ */
/* 6. Named shapes                                                     */
/* ------------------------------------------------------------------ */

export type SymbolShapeId =
  | "single-sustained-symbol"
  | "frame-symbol"
  | "glossed-symbol"
  | "unglossed-returning-symbol"
  | "transforming-symbol"
  | "opposed-pair"
  | "meeting-opposites"
  | "crowded-symbol-field"
  | "late-arriving-symbol"
  | "lone-appearance"
  | "declared-symbol-absent"
  | "candidate-nobody-declared";

export interface SymbolShapeDefinition {
  id: SymbolShapeId;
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
  partial: Omit<SymbolShapeDefinition, "provenance">,
): SymbolShapeDefinition {
  return { ...partial, provenance: FEATURE_PROVENANCE };
}

export const SYMBOL_SHAPES: readonly SymbolShapeDefinition[] = [
  shapeDefinition({
    id: "single-sustained-symbol",
    name: "Single sustained symbol",
    tradition:
      "the one-symbol piece: a single charged thing the writing keeps returning to until it carries the whole",
    definition:
      "Exactly one candidate stands in the piece, and it appears at least three times.",
    limits:
      "Other symbols may appear once in plain company, or return just under a raised minimum; the inventory shows those beside the sustained one. One candidate can also be a subject's necessary vocabulary.",
  }),
  shapeDefinition({
    id: "frame-symbol",
    name: "Frame symbol",
    tradition:
      "frame tale and ring composition: the thing that opens the piece is there to close it, changed by everything between",
    definition:
      "Across at least three written lines, a candidate stands in both the first written line and the last.",
    limits:
      "Standing in the first and last lines is a position, not a promise that the ending answers the opening; what the return does there is the writer's and reader's reading.",
  }),
  shapeDefinition({
    id: "glossed-symbol",
    name: "Glossed symbol",
    tradition:
      "the explained symbol: the page says outright what the thing stands for, in the open, at least once",
    definition:
      "At least one candidate occurrence carries an explicit gloss marker in its company.",
    limits:
      "A gloss can be a character's reading, a narrator's simplification, or a deliberate misdirection; the test records that the page glosses, not that the gloss settles the meaning.",
  }),
  shapeDefinition({
    id: "unglossed-returning-symbol",
    name: "Unglossed returning symbol",
    tradition:
      "the silent symbol: the thing returns and returns and is never explained, so its charge accumulates without a stated meaning",
    definition:
      "A candidate appears at least three times, is never explicitly glossed, and never keeps abstract company within the stated window.",
    limits:
      "Silence in this test is the absence of gloss markers and listed abstract words nearby; state company, negation, and placement can still charge every appearance, and the contexts reading shows them.",
  }),
  shapeDefinition({
    id: "transforming-symbol",
    name: "Transforming symbol",
    tradition:
      "the developing symbol: planted then broken, locked then open — the condition of the thing changes as the piece proceeds",
    definition:
      "A candidate whose earliest state groups in company and latest state groups both stand, at different occurrences, and differ.",
    limits:
      "State words are neighbouring words, not syntax or meaning: a state belonging to the next thing in the line counts, and a symbol can transform in meaning while its stated condition never changes.",
  }),
  shapeDefinition({
    id: "opposed-pair",
    name: "Opposed pair",
    tradition:
      "the opposed pair: light and shadow, seed and ash, crown and chain — two things whose charge comes partly from standing against each other",
    definition:
      "At least one authored opposition pair has both of its symbols present in the piece, singles included.",
    limits:
      "The pairings are authored from one tradition of reading. A piece can hold both things as allies, and can oppose things the catalog pairs otherwise; the system reading shows meetings beyond the authored list.",
  }),
  shapeDefinition({
    id: "meeting-opposites",
    name: "Meeting opposites",
    tradition:
      "the confrontation of opposites: the opposed things brought into one line, where the piece has to hold them together",
    definition:
      "At least one authored opposition pair stands together in at least one written line.",
    limits:
      "Sharing a line is co-presence, not confrontation: a catalogue line can gather opposites that never touch in the story, and opposed things can govern a piece from opposite ends without meeting.",
  }),
  shapeDefinition({
    id: "crowded-symbol-field",
    name: "Crowded symbol field",
    tradition:
      "the crowded field: many charged things at once, a bestiary or a cabinet of symbols rather than a single emblem",
    definition:
      "At least four candidates stand in the piece, drawn from at least three symbol families.",
    limits:
      "A crowded field can be a setting's necessary furniture — the harbour passage names the harbour things — as readily as a deliberate system; the inventory and system readings show the spread.",
  }),
  shapeDefinition({
    id: "late-arriving-symbol",
    name: "Late-arriving symbol",
    tradition:
      "the late symbol: the charged thing withheld until the final movement, then returned to before the close",
    definition:
      "A candidate appears at least twice, and its first occurrence stands in the final third of the written lines.",
    limits:
      "Thirds count written lines as laid out. A symbol present earlier under another name, or pictured without being named, arrives late here however early it arrived in the story.",
  }),
  shapeDefinition({
    id: "lone-appearance",
    name: "Lone appearance",
    tradition:
      "the single charged thing in an otherwise plain piece: one dove, one bell, never returned to and never explained",
    definition:
      "Written lines are present, at least one catalog symbol stands in them, and no symbol returns the stated number of times or arrives glossed.",
    limits:
      "A lone appearance can carry a whole piece precisely by standing alone. The test describes return and gloss, not weight; the inventory lists every single appearance.",
  }),
  shapeDefinition({
    id: "declared-symbol-absent",
    name: "Declared symbol absent",
    tradition:
      "the symbol on the writer's list that the draft has not yet taken up — or has let go",
    definition:
      "At least one declared symbol's stated forms never appear in the written lines.",
    limits:
      "The declaration is read at its stated wording; the symbol may be present under another name, which declaring that form would show.",
  }),
  shapeDefinition({
    id: "candidate-nobody-declared",
    name: "Candidate nobody declared",
    tradition:
      "the unlisted symbol: a charged thing the page keeps returning to that the writer's own list does not name",
    definition:
      "At least one symbol is declared, and at least one candidate is linked from no declaration.",
    limits:
      "An undeclared candidate can be a symbol the writer has not listed yet, or necessary vocabulary returning; the declared reading names each one beside the declarations.",
  }),
];

export const SYMBOL_SHAPE_IDS: readonly SymbolShapeId[] = SYMBOL_SHAPES.map(
  (shape) => shape.id,
);

export function getSymbolShape(id: string): SymbolShapeDefinition | null {
  return SYMBOL_SHAPES.find((shape) => shape.id === id) ?? null;
}

export interface SymbolShapeMatch {
  id: SymbolShapeId;
  name: string;
  /** The counts and positions that meet the stated test. */
  evidence: string;
  /** Symbol ids involved, where the shape names them. */
  symbolIds: readonly string[];
  /** Written indexes involved, where the shape names them. */
  writtenIndexes: readonly number[];
}

export interface SymbolShapesResult {
  writtenLineCount: number;
  /** Every shape whose exact test is met, in catalog order. */
  matches: readonly SymbolShapeMatch[];
  matchedShapeIds: readonly SymbolShapeId[];
  notes: readonly string[];
}

function shapesResult(
  parsed: ParsedInput,
  symbols: readonly SymbolInternal[],
  developments: readonly SymbolDevelopment[],
  system: SystemInternal,
  declared: DeclaredSymbolsResult,
): SymbolShapesResult {
  const matches: SymbolShapeMatch[] = [];
  const add = (
    id: SymbolShapeId,
    evidence: string,
    symbolIds: readonly string[] = [],
    writtenIndexes: readonly number[] = [],
  ) => {
    const definition = getSymbolShape(id);
    matches.push({
      id,
      name: definition?.name ?? id,
      evidence,
      symbolIds,
      writtenIndexes,
    });
  };
  const candidates = candidatesOf(symbols);
  const lineCount = parsed.lines.length;

  if (candidates.length === 1 && candidates[0].summary.count >= 3) {
    const only = candidates[0];
    add(
      "single-sustained-symbol",
      `"${only.entry.id}" is the one candidate, appearing ${only.summary.count} times at written lines ${only.summary.writtenIndexes.map((i) => i + 1).join(", ")}.`,
      [only.entry.id],
      only.summary.writtenIndexes,
    );
  }

  const frame = developments.filter((row) => row.frameSymbol);
  if (frame.length > 0) {
    add(
      "frame-symbol",
      `${frame.map((row) => `"${row.id}"`).join(", ")} ${frame.length === 1 ? "stands" : "stand"} in both the first written line and the last (written line ${lineCount}).`,
      frame.map((row) => row.id),
      [0, lineCount - 1],
    );
  }

  const glossed = candidates.filter(
    (symbol) => symbol.summary.glossedCount > 0,
  );
  if (glossed.length > 0) {
    const glossedIndexes = glossed.flatMap((symbol) =>
      symbol.occurrences
        .filter((occ) => occ.contextKind === "explicitly-glossed")
        .map((occ) => occ.writtenIndex),
    );
    add(
      "glossed-symbol",
      `${glossed.map((symbol) => `"${symbol.entry.id}" (${symbol.summary.glossedCount} glossed ${plural(symbol.summary.glossedCount, "occurrence")})`).join(", ")} ${glossed.length === 1 ? "is" : "are"} glossed outright in company.`,
      glossed.map((symbol) => symbol.entry.id),
      [...new Set(glossedIndexes)].sort((a, b) => a - b),
    );
  }

  const unglossed = candidates.filter(
    (symbol) =>
      symbol.summary.count >= 3 &&
      symbol.summary.glossedCount === 0 &&
      symbol.summary.abstractCompanyWords.length === 0,
  );
  if (unglossed.length > 0) {
    add(
      "unglossed-returning-symbol",
      `${unglossed.map((symbol) => `"${symbol.entry.id}" (${symbol.summary.count} appearances)`).join(", ")} ${unglossed.length === 1 ? "returns" : "return"} without a gloss and without abstract company.`,
      unglossed.map((symbol) => symbol.entry.id),
      unglossed.flatMap((symbol) => [...symbol.summary.writtenIndexes]),
    );
  }

  const transforming = developments.filter((row) => row.stateChanged);
  if (transforming.length > 0) {
    add(
      "transforming-symbol",
      transforming
        .map(
          (row) =>
            `"${row.id}" is first found with ${row.earliestStateGroupIds.join(", ")} company at written line ${(row.earliestStateWrittenIndex ?? 0) + 1} and last with ${row.latestStateGroupIds.join(", ")} company at written line ${(row.latestStateWrittenIndex ?? 0) + 1}`,
        )
        .join("; ") + ".",
      transforming.map((row) => row.id),
      transforming.flatMap((row) =>
        [row.earliestStateWrittenIndex, row.latestStateWrittenIndex].filter(
          (index): index is number => index !== null,
        ),
      ),
    );
  }

  const opposed = system.result.oppositionReadings.filter(
    (reading) => reading.bothPresent,
  );
  if (opposed.length > 0) {
    add(
      "opposed-pair",
      opposed
        .map(
          (reading) =>
            `${reading.name.toLowerCase()} both stand ("${reading.firstId}" ${reading.firstCount} ${plural(reading.firstCount, "time")}, "${reading.secondId}" ${reading.secondCount} ${plural(reading.secondCount, "time")})`,
        )
        .join("; ") + ".",
      opposed.flatMap((reading) => [reading.firstId, reading.secondId]),
      opposed.flatMap((reading) => [
        ...reading.firstWrittenIndexes,
        ...reading.secondWrittenIndexes,
      ]),
    );
  }

  const meetingOpposites = system.result.oppositionReadings.filter(
    (reading) => reading.lineMeetingCount > 0,
  );
  if (meetingOpposites.length > 0) {
    add(
      "meeting-opposites",
      meetingOpposites
        .map(
          (reading) =>
            `${reading.name.toLowerCase()} share ${reading.lineMeetingCount} written ${plural(reading.lineMeetingCount, "line")} (${reading.sharedWrittenIndexes.map((i) => i + 1).join(", ")})`,
        )
        .join("; ") + ".",
      meetingOpposites.flatMap((reading) => [
        reading.firstId,
        reading.secondId,
      ]),
      meetingOpposites.flatMap((reading) => [
        ...reading.sharedWrittenIndexes,
      ]),
    );
  }

  const candidateFamilies = new Set(
    candidates.map((symbol) => symbol.entry.family),
  );
  if (candidates.length >= 4 && candidateFamilies.size >= 3) {
    add(
      "crowded-symbol-field",
      `${candidates.length} candidates stand in the piece, drawn from ${candidateFamilies.size} symbol families: ${candidates.map((symbol) => symbol.entry.id).join(", ")}.`,
      candidates.map((symbol) => symbol.entry.id),
      candidates.flatMap((symbol) => [...symbol.summary.writtenIndexes]),
    );
  }

  const lateArriving = candidates.filter(
    (symbol) =>
      symbol.summary.count >= 2 &&
      lineCount > 0 &&
      thirdOf(symbol.summary.writtenIndexes[0], lineCount) === "end",
  );
  if (lateArriving.length > 0) {
    add(
      "late-arriving-symbol",
      lateArriving
        .map(
          (symbol) =>
            `"${symbol.entry.id}" first stands at written line ${symbol.summary.writtenIndexes[0] + 1} of ${lineCount} and appears ${symbol.summary.count} times`,
        )
        .join("; ") + ".",
      lateArriving.map((symbol) => symbol.entry.id),
      lateArriving.flatMap((symbol) => [...symbol.summary.writtenIndexes]),
    );
  }

  if (lineCount > 0 && symbols.length > 0 && candidates.length === 0) {
    add(
      "lone-appearance",
      `${symbols.length} catalog ${plural(symbols.length, "symbol")} ${symbols.length === 1 ? "stands" : "stand"} in the piece (${symbols.map((symbol) => symbol.entry.id).join(", ")}), none returning ${parsed.options.minOccurrences} times or arriving glossed.`,
      symbols.map((symbol) => symbol.entry.id),
      symbols.flatMap((symbol) => [...symbol.summary.writtenIndexes]),
    );
  }

  if (declared.absentNames.length > 0) {
    add(
      "declared-symbol-absent",
      `Declared and absent at their stated wording: ${declared.absentNames.join(", ")}.`,
      [],
      [],
    );
  }

  if (declared.declaredCount > 0 && declared.undeclaredCandidateCount > 0) {
    add(
      "candidate-nobody-declared",
      `${declared.undeclaredCandidateCount} candidate ${plural(declared.undeclaredCandidateCount, "symbol")} ${declared.undeclaredCandidateCount === 1 ? "is" : "are"} named by no declaration: ${declared.undeclaredCandidateIds.join(", ")}.`,
      declared.undeclaredCandidateIds,
      candidates
        .filter((symbol) =>
          declared.undeclaredCandidateIds.includes(symbol.entry.id),
        )
        .flatMap((symbol) => [...symbol.summary.writtenIndexes]),
    );
  }

  const notes: string[] = [...parsed.notes];
  if (lineCount > 0 && matches.length === 0) {
    notes.push(
      "No named symbol shape's exact test is met. Matching no shape is an ordinary outcome; the inventory, contexts, and system readings still describe the symbols present.",
    );
  }
  return {
    writtenLineCount: lineCount,
    matches,
    matchedShapeIds: matches.map((match) => match.id),
    notes,
  };
}

export function analyzeSymbolShapes(
  input: SymbolDepthTextInput,
): SymbolShapesResult {
  const parsed = parseInput(input);
  const symbols = buildSymbols(parsed);
  return shapesResult(
    parsed,
    symbols,
    candidatesOf(symbols).map((symbol) => buildDevelopment(parsed, symbol)),
    buildSystem(parsed, symbols),
    declaredResult(parsed, symbols),
  );
}

/* ------------------------------------------------------------------ */
/* Aggregate                                                           */
/* ------------------------------------------------------------------ */

export interface SymbolDepthAnalysis {
  version: string;
  inventory: SymbolInventoryResult;
  contexts: SymbolContextsResult;
  declared: DeclaredSymbolsResult;
  development: SymbolDevelopmentResult;
  system: SymbolSystemResult;
  shapes: SymbolShapesResult;
  /** Descriptive summary lines; contains no grade language. */
  summary: readonly string[];
  assumptions: readonly string[];
  notes: readonly string[];
}

const ASSUMPTIONS: readonly string[] = [
  "A symbol candidate is a concrete thing from an authored catalog (or one the writer adds) that returns the stated number of times or arrives explicitly glossed — not proof of symbolic intent. A subject's necessary vocabulary returns the same way on the page, and a symbol carried by synonyms, pronouns, or an unnamed picture returns invisibly here.",
  "Conventional associations and counter-readings are authored starting points from some traditions, not a universal dictionary: a dove does not carry peace into every piece. The writer's declared meanings are kept visibly separate from the catalog's, and only the declaration says what a symbol stands for here.",
  "Form matching gathers inflections by shared candidate bases, so \"ashes\" reads with \"ash\", \"leaves\" with a leaf symbol where one is added, and the verb \"dove\" reads with the bird; exact forms stand beside every symbol so the gathering can be re-read. Writer-added and declared multi-word forms match their exact normalized wording inside a line and never cross a line break.",
  "Company is the words within the stated window of an occurrence inside its own line — gloss markers, abstract words, and state words found there. Cues describe observable framing, not meaning: a broken key can be only a broken key, and a plain-company occurrence can carry the whole piece.",
  "Gaps, absences, thirds, meetings, and oppositions count written lines and stanzas as laid out or as supplied. None of these figures measures time, scenes, importance, or what a thing means. Tables follow occurrence count then first appearance, or first appearance alone, and listing order is an ordering for reading, not a ranking of worth.",
];

/** All six readings over one shared parse of the input. */
export function analyzeSymbolDepth(
  input: SymbolDepthTextInput,
): SymbolDepthAnalysis {
  const parsed = parseInput(input);
  const symbols = buildSymbols(parsed);
  const candidates = candidatesOf(symbols);
  const developments = candidates.map((symbol) =>
    buildDevelopment(parsed, symbol),
  );
  const system = buildSystem(parsed, symbols);
  const declared = declaredResult(parsed, symbols);

  const inventory = inventoryResult(parsed, symbols);
  const contexts = contextsResult(parsed, symbols);
  const development = developmentResult(parsed, symbols, developments);
  const shapes = shapesResult(
    parsed,
    symbols,
    developments,
    system,
    declared,
  );

  const summary: string[] = [];
  if (parsed.lines.length === 0) {
    summary.push(
      "No written lines yet. Symbol inventory, charged contexts, declared meanings, development, system, and named shapes will appear as lines arrive.",
    );
  } else {
    summary.push(
      `${parsed.lines.length} written ${plural(parsed.lines.length, "line")} in ${parsed.stanzaCount} ${plural(parsed.stanzaCount, "stanza")}, ${parsed.wordCount} ${plural(parsed.wordCount, "word")}; ${inventory.presentCount} catalog ${plural(inventory.presentCount, "symbol")} present across ${inventory.symbolOccurrenceCount} occurrences, ${inventory.candidateCount} of them ${inventory.candidateCount === 1 ? "a candidate" : "candidates"} standing in ${inventory.linesWithCandidate} of ${parsed.lines.length} written lines.`,
    );
    if (candidates.length > 0) {
      const first = candidates[0];
      summary.push(
        `The most-returned symbol, "${first.entry.id}", is written ${first.summary.count} ${plural(first.summary.count, "time")} at written lines ${first.summary.writtenIndexes.map((i) => i + 1).join(", ")}${first.summary.glossedCount > 0 ? `, glossed outright ${first.summary.glossedCount} ${plural(first.summary.glossedCount, "time")}` : ", never glossed outright"}.`,
      );
    }
    if (contexts.candidateOccurrenceCount > 0) {
      summary.push(
        `Candidate occurrences read ${contexts.glossedCount} explicitly glossed, ${contexts.chargedCount} in charged company, and ${contexts.plainCount} in plain company.`,
      );
    }
    const transforming = developments.find((row) => row.stateChanged);
    if (transforming) {
      summary.push(
        `"${transforming.id}" changes condition across the piece: first found with ${transforming.earliestStateGroupIds.join(", ")} company at written line ${(transforming.earliestStateWrittenIndex ?? 0) + 1}, last with ${transforming.latestStateGroupIds.join(", ")} company at written line ${(transforming.latestStateWrittenIndex ?? 0) + 1}.`,
      );
    }
    const opposed = system.result.oppositionReadings.filter(
      (reading) => reading.bothPresent,
    );
    if (opposed.length > 0) {
      summary.push(
        `Opposed pairs standing in the piece: ${opposed.map((reading) => `${reading.name.toLowerCase()} (${reading.lineMeetingCount === 0 ? "never in one line" : `sharing ${reading.lineMeetingCount} written ${plural(reading.lineMeetingCount, "line")}`})`).join("; ")}.`,
      );
    }
    if (declared.declaredCount > 0) {
      summary.push(
        `${declared.declaredCount} declared ${plural(declared.declaredCount, "symbol")} read against the page${declared.absentNames.length > 0 ? `; absent at their stated wording: ${declared.absentNames.join(", ")}` : ""}; ${declared.undeclaredCandidateCount} candidate ${plural(declared.undeclaredCandidateCount, "symbol")} ${declared.undeclaredCandidateCount === 1 ? "is" : "are"} named by no declaration.`,
      );
    }
    if (shapes.matches.length > 0) {
      summary.push(
        `Named symbol shapes matched: ${shapes.matches.map((match) => match.name.toLowerCase()).join(", ")}. Each match describes architecture, not meaning.`,
      );
    }
    summary.push(
      "Counts say where a thing stands and what stands near it; what it means is the writer's and the reader's work, and is not measured here.",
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
    version: SYMBOL_DEPTH_VERSION,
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
