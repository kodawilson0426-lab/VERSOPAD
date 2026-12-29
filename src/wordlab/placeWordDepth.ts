// VersoPad place/space-word depth — descriptive place and
// space wording for the Word Lab. Original logic and authored
// tables; every gloss and note below is written for this module,
// and no dictionary text, gazetteer, map product, address
// database, or external asset is copied.
//
// What this module reads, descriptively:
//
//   - an authored catalog of place/space wording in ten kinds —
//     interiors (kitchen, attic, corridor), dwellings (cottage,
//     apartment, nest), buildings (library, lighthouse, station),
//     settlements (village, suburb, plaza), landscapes (forest,
//     cliff, marsh), waterscapes (river, harbor, lagoon), routes
//     (lane, bridge, staircase, mile), boundaries (gate, shore,
//     horizon), regions (county, continent, planet, universe),
//     and relative wording anchored to a speaker or a scene
//     (here, upstairs, nearby, beside, somewhere) — each with a
//     scale neighborhood, an enclosure, a setting, a register
//     note, and the senses the same spelling can carry;
//   - the forms actually present in a passage: plain words,
//     plurals and possessives (cities, the city's streets),
//     phrases (living room, town square, dead end), modifier
//     phrases (old stone cottage, north-facing room), possessive
//     phrases (mother's house), hyphenated compounds (cul-de-sac,
//     riverside is one word, ember-hollow is a candidate),
//     abbreviations (St., Ave., Mt., Ft.), derived forms
//     (spacious, roomy, homeless), distance phrases (three miles
//     north, two blocks away, five floors up), numbered places
//     (Room 204, Platform 9, Gate 12), address-shaped forms
//     (12 Oak Street), generic-plus-name forms (Mount Rainier,
//     Lake Erie, Oak Street), and capitalized proper-place
//     candidates after a locative preposition (in Riverton);
//   - passage texture: enclosed interiors beside open landscape,
//     intimate rooms beside regional or cosmic scale, routes and
//     boundaries beside the places they join or divide, indoor
//     wording beside outdoor wording, generic place words beside
//     proper-name candidates, and the roles place forms play —
//     location, destination, source, path, proximity — read off
//     the preposition in front of them;
//   - ambiguity: bank the river edge beside bank the money
//     house, park the green beside park the car, spring the
//     water source beside spring the season and the coil, court,
//     floor and story, block, bridge, house and home, room and
//     space and place, capital, state, country, field, ground,
//     earth and world, bay, port, channel, passage, cell, ward,
//     quarter, summit, plain, desert, yard, square, market, shop
//     and store, school, station, terminal, platform, dock,
//     tower, edge, border, side, end, top, front and back, left
//     and right, St. the street beside St. the saint, Dr. the
//     drive beside Dr. the doctor, Ft. the fort beside ft the
//     feet, and capitalized spellings that also serve as given
//     names or surnames (River, Cliff, Lane, Meadow arrived).
//     Every candidate stays open; nearby cue words and the shape
//     of the construction are counted as a lean, never a ruling,
//     unless the caller supplies their own knowledge.
//
// Descriptive, never prescriptive: a passage that never leaves
// one kitchen, a passage of nothing but proper names, a
// shoreline named for a bank, and a town reached only by
// distance phrases are all textures this module can name and
// count. It produces no quality verdict, no setting advice, and
// no suggested replacements; the catalog listings name how
// place can be worded, not how a passage ought to word it.
//
// Honesty rules, mirroring colorDepth.ts and timeDepth.ts:
// - A spelling with a place reading is not proof the place
//   reading is the one at work ("park the car", "a bank
//   account", "room to grow"). Such occurrences are labelled
//   ambiguous candidates, counted apart from settled place
//   forms, and can be left out by the caller.
// - A capitalized place word mid-sentence may be a given name
//   or surname (River arrived, Lane smiled). That possibility
//   is flagged as a candidate reading, never asserted.
// - A capitalized unknown after in, at, to, or from may be a
//   proper place, a person, or an organization. It is flagged
//   as a proper-place candidate with the open readings named;
//   no gazetteer is consulted and no identity is asserted.
// - An address-shaped form (12 Oak Street) is read as a shape
//   in the passage. The module stores no address book, checks
//   no address against the world, and reads no coordinates;
//   coordinate-shaped text is out of scope entirely.
// - An unknown hyphenated compound ending in a known place
//   word (ember-hollow) is flagged as a candidate compound:
//   the shape suggests place work, the catalog cannot confirm
//   it.
// - Profiles state their shares and their small-sample
//   status, so three place words are never dressed up as a
//   geography.
// - The caller's own place lexicon wins over the built-in
//   catalog form for form: a coined or fictional place word
//   (a moonhollow, a tidegate) is the writer's to tag, exactly
//   as in colorDepth.ts.
//
// Scope: English place/space wording. Ordinary verbs of motion
// (walked, drove standing alone), weather and light words with
// no place reading attached (bright, cold), and the small
// locative prepositions in, at, on, to, and from standing alone
// are out of scope; those prepositions are read as role markers
// in front of a place form, not counted as place forms
// themselves. Pure functions only: no storage, no DOM, no map,
// no clock, no randomness. PRIVACY: same limit as codex.ts —
// callers must not compute or store place profiles for locked
// private documents.

import { clampLimit } from "./modes";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; usage moves. */
export const PLACE_WORD_TABLES_VERSION = "place-word-depth-1";
export const PLACE_WORD_TABLES_REVIEW_DUE = "2027-12-29";

/** The ten kinds of place/space wording this module distinguishes. */
export type PlaceWordKind =
  | "interior"
  | "dwelling"
  | "building"
  | "settlement"
  | "landscape"
  | "waterscape"
  | "route"
  | "boundary"
  | "region"
  | "relative";

export const PLACE_WORD_KINDS: readonly PlaceWordKind[] = [
  "interior", "dwelling", "building", "settlement", "landscape",
  "waterscape", "route", "boundary", "region", "relative",
];

export interface PlaceWordKindInfo {
  kind: PlaceWordKind;
  label: string;
  description: string;
}

export const PLACE_WORD_KIND_INFO: readonly PlaceWordKindInfo[] = [
  { kind: "interior", label: "Interior", description: "Rooms and inside stretches of a building: kitchen, attic, corridor, stairwell. Interior wording puts the reader under a roof and inside walls, at the scale of bodies and furniture." },
  { kind: "dwelling", label: "Dwelling", description: "Places lived in: house, cottage, apartment, hut, nest. Dwelling wording carries shelter and belonging beside its walls, and home is its most loaded member." },
  { kind: "building", label: "Building", description: "Built structures with a public or working purpose: library, station, lighthouse, warehouse. Building wording names what a structure is for as much as where it stands." },
  { kind: "settlement", label: "Settlement", description: "Gatherings of dwellings and people: village, town, city, suburb, plaza, park. Settlement wording scales from a hamlet's handful of roofs to a metropolis." },
  { kind: "landscape", label: "Landscape", description: "Landforms and open country: forest, cliff, valley, desert, marsh. Landscape wording is the ground and growth a scene stands on, largely unbuilt." },
  { kind: "waterscape", label: "Waterscape", description: "Water places and their edges: river, lake, harbor, lagoon, waterfall. Waterscape wording carries movement, reflection, and the shore where land gives way." },
  { kind: "route", label: "Route", description: "Ways through space and the measures along them: lane, bridge, tunnel, staircase, mile, block. Route wording is space organized for travel, arrival, and departure." },
  { kind: "boundary", label: "Boundary", description: "Edges, openings, and dividing lines: gate, threshold, wall, border, horizon. Boundary wording is where one place ends and another begins, and where crossing happens." },
  { kind: "region", label: "Region", description: "Large named or unnamed stretches: county, continent, countryside, planet, universe. Region wording frames smaller places inside a wider geography or a wider dark." },
  { kind: "relative", label: "Relative", description: "Space anchored to a speaker or a scene: here, there, upstairs, nearby, beside, somewhere. Relative wording moves with the telling, which is its power and its slipperiness." },
];

/** The size neighborhood a place word sits in, smallest first. */
export type PlaceScale =
  | "intimate"
  | "room"
  | "building"
  | "local"
  | "settlement"
  | "landscape"
  | "regional"
  | "planetary"
  | "cosmic"
  | "unspecified";

export const PLACE_SCALES: readonly PlaceScale[] = [
  "intimate", "room", "building", "local", "settlement",
  "landscape", "regional", "planetary", "cosmic", "unspecified",
];

export interface PlaceScaleInfo {
  scale: PlaceScale;
  label: string;
  description: string;
}

export const PLACE_SCALE_INFO: readonly PlaceScaleInfo[] = [
  { scale: "intimate", label: "Intimate", description: "Body-close space: a nest, a burrow, a closet, bedside. Intimate wording keeps the place within arm's reach of the person inside it." },
  { scale: "room", label: "Room", description: "One enclosed stretch at furniture scale: kitchen, attic, chamber, studio. Most domestic scenes live at this scale." },
  { scale: "building", label: "Building", description: "A whole structure or a large part of one: house, library, tower, terminal. Building-scale wording can hold many rooms and many people at once." },
  { scale: "local", label: "Local", description: "A walkable patch: street, park, harbor, neighborhood, hillside. Local wording is the geography of errands, habits, and being known by sight." },
  { scale: "settlement", label: "Settlement", description: "A town-sized gathering: village, city, suburb, campus, port. Settlement wording carries crowds, services, and a name on a sign." },
  { scale: "landscape", label: "Landscape", description: "Country-sized stretches: forest, valley, desert, coastline, river. Landscape wording dwarfs a walker and sets the weather of a journey." },
  { scale: "regional", label: "Regional", description: "Map-division stretches: county, province, continent, countryside. Regional wording frames journeys and jurisdictions rather than single scenes." },
  { scale: "planetary", label: "Planetary", description: "Whole-world stretches: earth, world, hemisphere, atmosphere. Planetary wording lifts the frame until borders and weather systems share the page." },
  { scale: "cosmic", label: "Cosmic", description: "Past the planet: orbit, galaxy, universe, void. Cosmic wording dwarfs every human figure inside the scene on purpose." },
  { scale: "unspecified", label: "Unspecified", description: "No size neighborhood is built into the word: place, space, here, nearby. The neighbors in the sentence supply whatever size is in view." },
];

/** Rank of a scale neighborhood, for ordering and comparison. */
export const PLACE_SCALE_RANK: Readonly<Record<PlaceScale, number>> = {
  intimate: 0, room: 1, building: 2, local: 3, settlement: 4,
  landscape: 5, regional: 6, planetary: 7, cosmic: 8,
  unspecified: -1,
};

/** How a place word holds its space: walled, open, or between. */
export type PlaceEnclosure =
  | "enclosed"
  | "semi-enclosed"
  | "open"
  | "threshold"
  | "linear"
  | "unbounded"
  | "unspecified";

export const PLACE_ENCLOSURES: readonly PlaceEnclosure[] = [
  "enclosed", "semi-enclosed", "open", "threshold", "linear",
  "unbounded", "unspecified",
];

export interface PlaceEnclosureInfo {
  enclosure: PlaceEnclosure;
  label: string;
  description: string;
}

export const PLACE_ENCLOSURE_INFO: readonly PlaceEnclosureInfo[] = [
  { enclosure: "enclosed", label: "Enclosed", description: "Walls, a roof, or rock on most sides: kitchen, cave, cell, tunnel. Enclosed wording concentrates sound, smell, and company." },
  { enclosure: "semi-enclosed", label: "Semi-enclosed", description: "Partly walled or roofed, partly open to weather: porch, balcony, courtyard, harbor. Semi-enclosed wording is shelter with the sky still in view." },
  { enclosure: "open", label: "Open", description: "No roof and no near walls: meadow, plaza, desert, sea. Open wording spreads a scene out and lets distance do the describing." },
  { enclosure: "threshold", label: "Threshold", description: "An opening or edge made for crossing: doorway, gate, shore, border. Threshold wording holds two places in one word and charges the step between them." },
  { enclosure: "linear", label: "Linear", description: "Stretched along a line of travel: road, river, corridor, coastline. Linear wording organizes space as before and after along a path." },
  { enclosure: "unbounded", label: "Unbounded", description: "No stated edge at all: universe, void, everywhere, space itself. Unbounded wording is a claim about all of space, made from inside one corner of it." },
  { enclosure: "unspecified", label: "Unspecified", description: "The word itself does not say how its space is held: place, site, nearby. The sentence around it supplies the walls or the weather." },
];

/** Where a place word sits against roof, ground, and sky. */
export type PlaceSetting =
  | "indoor"
  | "outdoor"
  | "underground"
  | "elevated"
  | "waterside"
  | "celestial"
  | "mixed"
  | "unspecified";

export const PLACE_SETTINGS: readonly PlaceSetting[] = [
  "indoor", "outdoor", "underground", "elevated", "waterside",
  "celestial", "mixed", "unspecified",
];

export interface PlaceSettingInfo {
  setting: PlaceSetting;
  label: string;
  description: string;
}

export const PLACE_SETTING_INFO: readonly PlaceSettingInfo[] = [
  { setting: "indoor", label: "Indoor", description: "Under a roof and inside walls: kitchen, lobby, attic. Indoor wording carries lamplight, heating, and other people's habits." },
  { setting: "outdoor", label: "Outdoor", description: "Open to sky and weather: field, street, plaza, forest. Outdoor wording lets season and daylight into every scene." },
  { setting: "underground", label: "Underground", description: "Below the surface: cellar, cave, tunnel, mine. Underground wording trades daylight for echo, damp, and concealment." },
  { setting: "elevated", label: "Elevated", description: "Raised above the surrounding ground: balcony, summit, tower, rooftop. Elevated wording buys a view and charges vertigo or exposure for it." },
  { setting: "waterside", label: "Waterside", description: "On or beside water: shore, dock, harbor, riverbank. Waterside wording keeps a reflective, moving edge in the scene." },
  { setting: "celestial", label: "Celestial", description: "Off the ground entirely: orbit, atmosphere, galaxy, void. Celestial wording sets human scale against the dark between worlds." },
  { setting: "mixed", label: "Mixed", description: "Indoor and outdoor parts under one name: house, school, station, farm. Mixed wording lets a scene move through a doorway without changing its address." },
  { setting: "unspecified", label: "Unspecified", description: "The word does not settle roof or sky: place, region, here. Neighbors in the sentence do that work." },
];

/**
 * The social weather a place word tends to travel in. A
 * register note describes where readers usually meet a form;
 * using it elsewhere is a choice with an effect.
 */
export type PlaceRegister =
  | "neutral"
  | "everyday"
  | "literary"
  | "formal"
  | "technical"
  | "archaic";

export const PLACE_REGISTERS: readonly PlaceRegister[] = [
  "neutral", "everyday", "literary", "formal", "technical",
  "archaic",
];

export interface PlaceRegisterInfo {
  register: PlaceRegister;
  label: string;
  description: string;
}

export const PLACE_REGISTER_INFO: readonly PlaceRegisterInfo[] = [
  { register: "neutral", label: "Neutral", description: "At home in most written registers: house, street, town, river. The wording reads as plain placement rather than voice." },
  { register: "everyday", label: "Everyday", description: "Kitchen, workplace, and diary naming: upstairs, downtown, the yard, a block away. The place named is one the reader has stood in on a schedule." },
  { register: "literary", label: "Literary", description: "Wording chosen for sound and atmosphere: glen, dell, threshold, the wilds. The name does scene-setting work beside its placing work." },
  { register: "formal", label: "Formal", description: "Ceremony, law, and official geography: residence, province, capital, premises. The place arrives with occasion or authority attached." },
  { register: "technical", label: "Technical", description: "Measurement and specification naming: kilometer, perimeter, hemisphere, habitat. These names pin a place for people who survey or study it." },
  { register: "archaic", label: "Archaic", description: "Older place dress: dwelling in some rooms, thorp, the marches, without for outside. The word marks a period voice or a deliberately old-fashioned narrator on sight." },
];

/** Finer surface dress of a place form in a passage. */
export type PlaceFormStyle =
  | "plain-word"
  | "plural"
  | "possessive"
  | "spaced-phrase"
  | "hyphenated-compound"
  | "modifier-phrase"
  | "possessive-phrase"
  | "abbreviation"
  | "derived"
  | "distance-phrase"
  | "numbered-place"
  | "address"
  | "proper-phrase"
  | "proper-name-candidate"
  | "candidate-compound";

export const PLACE_FORM_STYLES: readonly PlaceFormStyle[] = [
  "plain-word", "plural", "possessive", "spaced-phrase",
  "hyphenated-compound", "modifier-phrase", "possessive-phrase",
  "abbreviation", "derived", "distance-phrase", "numbered-place",
  "address", "proper-phrase", "proper-name-candidate",
  "candidate-compound",
];

/**
 * The role a place form plays in its clause, read off the
 * preposition in front of it. A candidate reading of surface
 * shape, not a parse of the whole sentence.
 */
export type PlaceRole =
  | "location"
  | "destination"
  | "source"
  | "path"
  | "proximity"
  | "relation"
  | "standalone";

export const PLACE_ROLES: readonly PlaceRole[] = [
  "location", "destination", "source", "path", "proximity",
  "relation", "standalone",
];

export interface PlaceRoleInfo {
  role: PlaceRole;
  label: string;
  description: string;
}

export const PLACE_ROLE_INFO: readonly PlaceRoleInfo[] = [
  { role: "location", label: "Location", description: "The place a scene or thing sits in or at: in the kitchen, at the harbor, on the shore. Location wording anchors what is already there." },
  { role: "destination", label: "Destination", description: "The place movement aims at: to the village, into the forest, toward the gate. Destination wording pulls a scene forward." },
  { role: "source", label: "Source", description: "The place movement or origin comes from: from the coast, out of the cave. Source wording carries departure and origin with it." },
  { role: "path", label: "Path", description: "The place movement passes through or along: through the tunnel, along the river, across the field. Path wording stretches a journey across the page." },
  { role: "proximity", label: "Proximity", description: "The place something sits near or beside: near the bridge, beside the lake, next to the station. Proximity wording places by neighbor rather than by address." },
  { role: "relation", label: "Relation word", description: "The form itself does the relating: beside, between, beyond, upstairs. Relation wording positions a scene without naming a second place." },
  { role: "standalone", label: "Standalone", description: "No role-marking preposition in front: the kitchen was warm, a village slept. The place stands as subject, object, or topic in its own right." },
];

/** Grammatical dress a reading of a spelling can wear. */
export type PlaceGrammar =
  | "noun"
  | "verb"
  | "adjective"
  | "adverb"
  | "preposition"
  | "name"
  | "other";

/** One reading a place spelling can carry. Several = ambiguous. */
export interface PlaceSense {
  /** Stable id within the entry, e.g. "river-edge", "money-house". */
  id: string;
  label: string;
  /** What the reading points at, in this module's own words. */
  gloss: string;
  /**
   * Nearby words that tend to travel with this reading. Counted
   * as a lean in a passage, never as a ruling.
   */
  cues: readonly string[];
  /** True when this reading is itself a place/space reading. */
  spatial: boolean;
  /** Grammatical dress of this reading, when it matters. */
  grammar: PlaceGrammar;
  /**
   * Surface spellings this reading belongs to, when it belongs
   * to one spelling only (the saint reading of St., the feet
   * reading of ft). Absent means every spelling of the entry.
   */
  surfaces?: readonly string[];
  /**
   * Capitalization this reading travels in, when case carries
   * the distinction (a capitalized name beside a lower-case
   * place word). Sentence-initial capitals count as either case.
   */
  capitalization?: "capitalized" | "lowercase";
  /**
   * Context that activates this reading. A gated reading stays
   * out of the counts until its context appears, so the
   * deceased reading of late in timeDepth.ts has its analogue
   * here in readings like the idiom sense of ground floor.
   */
  gate?: {
    preceding?: readonly string[];
    following?: readonly string[];
    cuesAny?: readonly string[];
  };
}

export interface PlaceCatalogEntry {
  /** Stable id, e.g. "kitchen", "living-room", "cul-de-sac". */
  id: string;
  /** Canonical display form, e.g. "living room", "cul-de-sac". */
  display: string;
  /** Other surface spellings seen ("theatre", "harbour", "cities"). */
  variants: readonly string[];
  /** Abbreviated spellings ("St", "Ave", "Mt"), when any exist. */
  abbreviations: readonly string[];
  kind: PlaceWordKind;
  scale: PlaceScale;
  enclosure: PlaceEnclosure;
  setting: PlaceSetting;
  register: PlaceRegister;
  /** Grammatical dress of the primary place reading. */
  grammar: PlaceGrammar;
  /** Pieces of a phrase ("living room" -> ["living", "room"]). */
  components: readonly string[];
  /** Head place word of a phrase ("living room" -> "room"), else null. */
  headForm: string | null;
  /** Authored gloss of the place reading, in this module's words. */
  gloss: string;
  /** Every reading this spelling commonly carries, place first. */
  senses: readonly PlaceSense[];
  /** Register / usage note, in plain terms. Descriptive only. */
  note: string;
  /** Ambiguity note, when one spelling carries several readings. */
  ambiguityNote?: string;
}

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

// ---------------------------------------------------------------------------
// Authored senses: the other work a place spelling does
// ---------------------------------------------------------------------------

interface SenseExtra {
  spatial?: boolean;
  grammar?: PlaceGrammar;
  surfaces?: readonly string[];
  capitalization?: "capitalized" | "lowercase";
  gate?: PlaceSense["gate"];
}

function sense(
  id: string, label: string, gloss: string,
  cues: readonly string[] = [], extra: SenseExtra = {},
): PlaceSense {
  return {
    id, label, gloss, cues,
    spatial: extra.spatial ?? false,
    grammar: extra.grammar ?? "noun",
    ...(extra.surfaces ? { surfaces: extra.surfaces } : {}),
    ...(extra.capitalization
      ? { capitalization: extra.capitalization } : {}),
    ...(extra.gate ? { gate: extra.gate } : {}),
  };
}

/** Words that tend to travel with a place reading of any spelling. */
const PLACE_CUES: readonly string[] = [
  "in", "at", "on", "near", "inside", "outside", "across",
  "through", "along", "beside", "behind", "beyond", "toward",
  "towards", "from", "into", "onto", "over", "under", "between",
  "among", "around", "past", "left", "entered", "reached",
  "arrived", "stood", "sat", "lived", "walked", "road", "door",
  "walls", "roof", "ground", "map", "north", "south", "east",
  "west",
];

/**
 * Non-place (and second place) readings, by display form. The
 * primary place reading is built from the entry's gloss and
 * always listed first; these are the readings that pull a
 * spelling away from the map, or toward a second map.
 */
const OTHER_SENSES: Record<string, readonly PlaceSense[]> = {
  room: [
    sense("opportunity", "room to grow",
      "space in the figurative sense: scope or opportunity, as in room to grow or no room for doubt",
      ["grow", "doubt", "improvement", "error", "negotiate", "breathe"]),
    sense("people-present", "the people in it",
      "the company gathered in a room, as in the room went quiet or read the room",
      ["quiet", "laughed", "gasped", "read", "silence", "applause"]),
  ],
  study: [
    sense("learning", "learning",
      "the act of learning or examining, as in the study of birds or hours of study",
      ["birds", "hours", "exam", "research", "field", "case", "showed"]),
    sense("verb", "verb: examine",
      "to examine closely or learn, as in study the map or study for the test",
      ["map", "test", "exam", "carefully", "hard", "medicine"],
      { grammar: "verb" }),
  ],
  den: [
    sense("animal-home", "animal's shelter",
      "the shelter of a wild animal, as in a fox's den under the roots",
      ["fox", "bear", "wolf", "lion", "cubs", "roots"],
      { spatial: true }),
    sense("vice-place", "place of vice",
      "a hidden place of gambling or worse in older telling, as in a den of thieves",
      ["thieves", "gambling", "vice", "iniquity", "opium"],
      { spatial: true }),
  ],
  gallery: [
    sense("art-institution", "art institution",
      "the institution that shows art, its staff and program, as in the gallery announced a show",
      ["announced", "exhibition", "curator", "show", "opening", "artists"],
      { spatial: true }),
    sense("balcony-seating", "balcony seating",
      "the highest seating in a theater, as in seats in the gallery",
      ["seats", "theater", "theatre", "peanut", "tickets"],
      { spatial: true }),
  ],
  chamber: [
    sense("legislative-body", "legislative body",
      "a law-making body or its membership, as in the lower chamber voted",
      ["voted", "senate", "deputies", "session", "members", "debate"]),
    sense("heart-space", "heart or machine space",
      "a hollow inside a body or machine, as in a heart chamber or a gun chamber",
      ["heart", "gun", "valve", "combustion", "bullet"],
      { spatial: true }),
  ],
  cell: [
    sense("biology", "living unit",
      "the smallest living unit of a body or plant, as in a blood cell",
      ["blood", "nerve", "plant", "microscope", "membrane", "division"]),
    sense("phone", "mobile phone",
      "a mobile phone in everyday shortening, as in call my cell",
      ["call", "phone", "number", "text", "ring", "charged"]),
    sense("spreadsheet", "spreadsheet box",
      "one box in a table of figures, as in the cell shows a total",
      ["spreadsheet", "column", "row", "total", "formula", "table"],
      { spatial: true }),
  ],
  ward: [
    sense("district", "city district",
      "a division of a city for voting or administration, as in the third ward",
      ["voting", "council", "district", "election", "alderman"],
      { spatial: true }),
    sense("guarded-person", "person under guard",
      "a child or person under a guardian's care, as in a ward of the court",
      ["court", "guardian", "child", "minor", "state"]),
    sense("verb-ward-off", "verb: ward off",
      "to turn something aside, as in ward off a blow or ward off illness",
      ["off", "blow", "illness", "evil", "attack"],
      { grammar: "verb", gate: { following: ["off"] } }),
  ],
  floor: [
    sense("story-level", "story level",
      "one level of a building counted in stories, as in the third floor",
      ["third", "second", "fourth", "top", "ground", "upper", "lower"],
      { spatial: true }),
    sense("audience-right", "right to speak",
      "the right to speak in a meeting, as in yield the floor or take the floor",
      ["yield", "take", "speaker", "meeting", "debate", "chair"]),
    sense("verb-fell", "verb: knock down or baffle",
      "to knock someone down, or to baffle them, as in floored by the question",
      ["question", "news", "punch", "completely", "floored"],
      { grammar: "verb" }),
  ],
  story: [
    sense("tale", "tale",
      "a told or written tale, as in a story about a fox or the story goes",
      ["told", "tell", "about", "goes", "book", "ending", "short"]),
    sense("news-report", "news report",
      "a news item, as in the story broke at dawn",
      ["broke", "news", "headline", "reported", "paper", "front"]),
  ],
  landing: [
    sense("arrival", "arrival",
      "the act of coming down or ashore, as in a rough landing or the landing of troops",
      ["rough", "smooth", "troops", "plane", "craft", "gear"]),
  ],
  deck: [
    sense("cards", "pack of cards",
      "a pack of playing cards, as in shuffle the deck",
      ["cards", "shuffle", "shuffled", "deal", "ace", "pack"]),
    sense("ship-floor", "ship's floor",
      "the floor of a ship or boat, as in on deck or below deck",
      ["ship", "boat", "sailors", "below", "captain", "sea"],
      { spatial: true }),
    sense("verb-knock-down", "verb: knock down",
      "to knock someone down with a blow, in informal telling",
      ["him", "her", "punch", "jaw", "flat"],
      { grammar: "verb" }),
  ],
  suite: [
    sense("furniture-set", "furniture set",
      "a matching set of furniture, as in a bedroom suite in oak",
      ["furniture", "oak", "sofa", "matching", "set"]),
    sense("music", "musical suite",
      "a set of musical pieces played together, as in a cello suite",
      ["cello", "music", "movements", "bach", "played"]),
    sense("software", "software bundle",
      "a bundle of programs sold together, as in an office suite",
      ["software", "programs", "office", "apps", "installed"]),
  ],
  lift: [
    sense("verb-raise", "verb: raise",
      "to raise or pick up, as in lift the box or lift her spirits",
      ["box", "spirits", "heavy", "weights", "lid", "ban"],
      { grammar: "verb" }),
    sense("ride", "ride in a car",
      "a ride given in a vehicle, as in give me a lift to town",
      ["give", "ride", "car", "town", "home", "thanks"]),
  ],
  home: [
    sense("adverb-homeward", "homeward (adverb)",
      "toward or at one's dwelling without a preposition, as in go home or drive home",
      ["go", "went", "drive", "drove", "come", "came", "heading", "walk"],
      { spatial: true, grammar: "adverb",
        gate: { cuesAny: ["go", "went", "drive", "drove", "come",
          "came", "heading", "walk", "run", "ran"] } }),
    sense("base", "base in a game",
      "the base a player aims for, as in home plate or run home",
      ["plate", "run", "base", "safe", "slide", "umpire"],
      { spatial: true }),
    sense("institution", "care institution",
      "a residence run for care, as in a nursing home or a children's home",
      ["nursing", "children", "care", "residents", "staff"],
      { spatial: true }),
    sense("home-page", "home page",
      "the opening page of a site or app, as in back to the home page",
      ["page", "screen", "button", "site", "app", "tap"],
      { spatial: true }),
  ],
  house: [
    sense("legislature", "legislative house",
      "a law-making body or its building, as in the House voted at midnight",
      ["voted", "senate", "speaker", "bill", "members", "session"],
      { spatial: true }),
    sense("verb-shelter", "verb: shelter or contain",
      "to give shelter to, or to contain, as in house the refugees or house the collection",
      ["refugees", "collection", "guests", "families", "archive", "museum"],
      { grammar: "verb" }),
    sense("audience", "theater audience",
      "the audience in a theater, as in a full house or bring the house down",
      ["full", "audience", "applause", "theater", "theatre", "packed"],
      { spatial: true }),
    sense("dynasty", "dynasty or firm",
      "a royal family line or a business firm, as in the House of Windsor in older telling",
      ["royal", "dynasty", "publishing", "fashion", "firm", "of"]),
  ],
  nest: [
    sense("verb-settle", "verb: settle in",
      "to settle snugly into a place, as in nest into the cushions",
      ["into", "cushions", "blankets", "corner", "down"],
      { grammar: "verb" }),
    sense("set-of-things", "set of fitting things",
      "a set of things fitting inside one another, as in a nest of tables",
      ["tables", "bowls", "boxes", "dolls", "of"]),
  ],
  shelter: [
    sense("verb-protect", "verb: protect",
      "to protect from weather or harm, as in shelter the seedlings or shelter from tax",
      ["seedlings", "tax", "income", "storm", "children", "from"],
      { grammar: "verb" }),
  ],
  lodge: [
    sense("verb-stay-or-stick", "verb: stay or stick",
      "to stay for a while, or to become stuck, as in lodge a complaint or a stone lodged in the tread",
      ["complaint", "stone", "tread", "appeal", "protest", "stuck"],
      { grammar: "verb" }),
    sense("club-branch", "club branch",
      "a local branch of a club or order, and its meeting place",
      ["members", "meeting", "masonic", "elks", "branch"],
      { spatial: true }),
  ],
  school: [
    sense("institution", "institution",
      "the institution and its people rather than the building, as in school was cancelled",
      ["cancelled", "canceled", "term", "principal", "students", "closed", "starts"],
      { spatial: true }),
    sense("fish-group", "group of fish",
      "a group of fish swimming together, as in a school of herring",
      ["fish", "herring", "tuna", "swimming", "sea", "sharks"]),
    sense("school-of-thought", "school of thought",
      "a shared way of thinking, as in a school of thought about tides",
      ["thought", "philosophy", "painters", "followers", "of"]),
  ],
  station: [
    sense("broadcast", "broadcast station",
      "a radio or television broadcaster, as in a local station played the song",
      ["radio", "television", "tv", "played", "broadcast", "fm", "channel"],
      { spatial: true }),
    sense("position-duty", "assigned position",
      "an assigned post or rank, as in a guard at his station or above her station",
      ["guard", "post", "rank", "above", "duty", "assigned"],
      { spatial: true }),
    sense("verb-post", "verb: post someone",
      "to assign someone to a post, as in station guards at the gate",
      ["guards", "troops", "soldiers", "gate", "door"],
      { grammar: "verb" }),
  ],
  terminal: [
    sense("adjective-final", "final (adjective)",
      "at the end, or incurable, as in a terminal illness or terminal decline",
      ["illness", "decline", "diagnosis", "stage", "disease", "cancer"],
      { grammar: "adjective" }),
    sense("computer", "computer terminal",
      "a screen and keyboard into a larger computer, as in type at the terminal",
      ["computer", "screen", "keyboard", "type", "typed", "command"],
      { spatial: true }),
  ],
  tower: [
    sense("verb-loom", "verb: loom over",
      "to rise far above, as in tower over the town or tower above the rest",
      ["over", "above", "rest", "town", "trees", "rage"],
      { grammar: "verb" }),
    sense("chess-piece", "chess piece",
      "the rook in chess under its older name, as in move the tower",
      ["chess", "rook", "board", "move", "king"]),
  ],
  market: [
    sense("trade", "trade itself",
      "buying and selling as an activity or system, as in the housing market or on the market",
      ["housing", "stock", "shares", "prices", "sell", "buyers", "crash"]),
    sense("verb-sell", "verb: promote and sell",
      "to promote something for sale, as in market the new planner",
      ["planner", "product", "book", "brand", "customers", "launch"],
      { grammar: "verb" }),
  ],
  shop: [
    sense("verb-buy", "verb: buy",
      "to buy things, as in shop for shoes or shop around for a price",
      ["for", "shoes", "around", "groceries", "online", "price"],
      { grammar: "verb" }),
    sense("workshop", "workshop",
      "a room or building for making and repairing, as in a machine shop",
      ["machine", "repair", "tools", "wood", "auto", "work"],
      { spatial: true }),
  ],
  store: [
    sense("verb-keep", "verb: keep in reserve",
      "to keep something for later, as in store grain for winter",
      ["grain", "winter", "data", "boxes", "away", "energy"],
      { grammar: "verb" }),
    sense("reserve", "reserve or stock",
      "a stock kept in reserve, as in a store of firewood",
      ["firewood", "food", "knowledge", "of", "laid", "winter"]),
  ],
  office: [
    sense("role", "role or post",
      "a position of authority, as in hold office or take office in spring",
      ["hold", "take", "took", "elected", "term", "public", "oath"]),
    sense("company-branch", "company branch",
      "a branch of a firm and its staff, as in the London office announced",
      ["announced", "staff", "branch", "firm", "head", "regional"],
      { spatial: true }),
  ],
  studio: [
    sense("company", "production company",
      "a film or recording company, as in the studio released the film",
      ["film", "released", "movie", "records", "executives", "lot"],
      { spatial: true }),
    sense("studio-flat", "one-room flat",
      "a one-room dwelling, as in a studio flat near the station",
      ["flat", "apartment", "rent", "kitchenette", "lease"],
      { spatial: true }),
  ],
  court: [
    sense("law", "court of law",
      "a law court, its judge and proceedings, as in court is in session",
      ["judge", "session", "case", "trial", "jury", "ruled", "evidence"],
      { spatial: true }),
    sense("royal-household", "royal household",
      "a ruler's household and attendants, as in the court of the winter queen",
      ["queen", "king", "royal", "attendants", "palace", "courtiers"],
      { spatial: true }),
    sense("sports-ground", "sports ground",
      "a marked ground for a racket or ball game, as in a tennis court",
      ["tennis", "basketball", "net", "serve", "players", "hoop"],
      { spatial: true }),
    sense("verb-woo", "verb: woo or invite",
      "to woo someone, or to invite a result, as in court disaster",
      ["disaster", "danger", "her", "him", "favor", "favour", "controversy"],
      { grammar: "verb" }),
  ],
  capital: [
    sense("money", "money and assets",
      "money or assets used to start or run something, as in raise capital",
      ["raise", "raised", "investment", "venture", "funds", "spending"]),
    sense("letter", "capital letter",
      "an uppercase letter, as in write it with a capital",
      ["letter", "letters", "uppercase", "write", "spelled"]),
    sense("adjective-chief", "chief (adjective)",
      "chief or punishable by death in set phrases, as in capital punishment or a capital offense",
      ["punishment", "offense", "offence", "crime", "sentence"],
      { grammar: "adjective" }),
  ],
  park: [
    sense("verb-leave-vehicle", "verb: leave a vehicle",
      "to leave a vehicle standing somewhere, as in park the car by the gate",
      ["car", "truck", "bike", "vehicle", "gate", "curb", "kerb", "lot"],
      { grammar: "verb" }),
    sense("verb-set-aside", "verb: set aside",
      "to set something aside for later, as in park that idea until Friday",
      ["idea", "question", "topic", "until", "later", "thought"],
      { grammar: "verb" }),
  ],
  square: [
    sense("shape", "four-sided shape",
      "a shape with four equal sides, as in draw a square on the page",
      ["draw", "sides", "shape", "corners", "page", "circle"]),
    sense("fair-honest", "fair and honest",
      "fair in dealing, as in a square deal or square with me",
      ["deal", "fair", "honest", "meal", "with"],
      { grammar: "adjective" }),
    sense("math", "number times itself",
      "a number multiplied by itself, as in the square of nine",
      ["nine", "root", "number", "squared", "equals"]),
  ],
  quarter: [
    sense("coin", "coin",
      "a twenty-five-cent coin in United States money, as in a quarter for the meter",
      ["coin", "cents", "change", "pocket", "meter", "dollar"]),
    sense("fifteen-minutes", "fifteen minutes",
      "a quarter of an hour on the clock, as in quarter past nine",
      ["past", "to", "hour", "nine", "ten", "o'clock"]),
    sense("fourth-part", "fourth part",
      "one of four equal parts, as in a quarter of the cake",
      ["cake", "of", "half", "third", "share", "cup"]),
    sense("mercy", "mercy",
      "leniency shown to an opponent, as in no quarter given",
      ["no", "given", "asked", "mercy", "enemy"]),
  ],
  field: [
    sense("discipline", "area of study or work",
      "an area of study or work, as in a field of research or her field is tides",
      ["research", "study", "work", "expert", "medicine", "physics", "leaders"]),
    sense("sports-ground", "sports ground",
      "a marked ground for a game, as in a football field under lights",
      ["football", "soccer", "baseball", "game", "lights", "players"],
      { spatial: true }),
    sense("verb-handle", "verb: handle or answer",
      "to handle questions or catch a ball, as in field questions from reporters",
      ["questions", "reporters", "calls", "ball", "grounder"],
      { grammar: "verb" }),
    sense("physics-field", "physics field",
      "an influence spread through space, as in a magnetic field",
      ["magnetic", "electric", "gravity", "force", "strength"]),
  ],
  plain: [
    sense("adjective-clear", "clear or unadorned (adjective)",
      "clear, simple, or unadorned, as in plain language or a plain dress",
      ["language", "dress", "sight", "truth", "simple", "yogurt", "english"],
      { grammar: "adjective" }),
  ],
  desert: [
    sense("verb-abandon", "verb: abandon",
      "to abandon a post or a person, as in desert the army or desert his post",
      ["army", "post", "ship", "wife", "husband", "duty", "soldiers"],
      { grammar: "verb" }),
    sense("deserts-earned", "what is earned",
      "what someone has earned, in the plural phrase just deserts",
      ["just", "deserts", "earned", "got"],
      { surfaces: ["deserts"] }),
  ],
  cave: [
    sense("verb-yield", "verb: yield",
      "to yield under pressure, as in cave in to demands or the roof caved in",
      ["in", "demands", "pressure", "roof", "ceiling", "finally"],
      { grammar: "verb", gate: { following: ["in"] } }),
  ],
  wood: [
    sense("material", "timber material",
      "the material of trees, cut for building or burning, as in a wood table",
      ["table", "fire", "burn", "carved", "grain", "polished", "oak"]),
  ],
  garden: [
    sense("verb-tend", "verb: tend plants",
      "to tend plants for pleasure or food, as in garden on weekends",
      ["weekends", "vegetables", "flowers", "tools", "gloves", "club"],
      { grammar: "verb" }),
  ],
  yard: [
    sense("measure", "unit of length",
      "a unit of length of three feet, as in ten yards of cloth",
      ["cloth", "feet", "inches", "fabric", "line", "rushing"],
      { spatial: true }),
    sense("work-yard", "work or storage yard",
      "an enclosed area for work or storage, as in a rail yard or a lumber yard",
      ["rail", "lumber", "scrap", "ships", "workers", "fence"],
      { spatial: true }),
  ],
  bank: [
    sense("money-house", "money house",
      "an institution that holds and lends money, and often its building, as in the bank on the corner",
      ["corner", "branch", "building", "robbed", "teller", "doors", "vault", "savings"],
      { spatial: true }),
    sense("account", "account",
      "an account holding money, as in a bank account, a bank loan, or bank interest",
      ["account", "money", "loan", "deposit", "interest", "balance"]),
    sense("verb-rely-or-tilt", "verb: rely, deposit, or tilt",
      "to rely on something, deposit money, or tilt in a turn, as in bank on her or the plane banked",
      ["on", "her", "him", "plane", "turn", "check", "cheque"],
      { grammar: "verb" }),
    sense("row-of-things", "row of similar things",
      "a row or set of similar things, as in a bank of switches or a bank of fog",
      ["switches", "fog", "clouds", "lights", "seats", "elevators"],
      { spatial: true }),
  ],
  spring: [
    sense("season", "season",
      "the season of lengthening light and new growth, as in flowers in spring",
      ["flowers", "season", "march", "april", "bloom", "leaves", "rain"]),
    sense("coil", "coil",
      "a coiled wire that stores and releases force, as in a mattress spring",
      ["coil", "mattress", "wire", "bounce", "bounced", "clock", "compressed"]),
    sense("verb-leap", "verb: leap or appear",
      "to jump suddenly or appear, as in spring from the chair or spring to mind",
      ["from", "up", "into", "chair", "mind", "action", "surprise", "trap"],
      { grammar: "verb" }),
  ],
  well: [
    sense("adjective-healthy", "healthy or good (adjective/adverb)",
      "in good health, or in a good way, as in feel well or sing well",
      ["feel", "felt", "sing", "sings", "done", "known", "very", "quite"],
      { grammar: "adjective" }),
    sense("discourse", "discourse marker",
      "a word that opens or softens talk, as in well, here we are",
      ["here", "now", "then", "yes", "actually", "anyway"],
      { grammar: "other" }),
    sense("verb-rise", "verb: rise up",
      "to rise or flow up, as in tears welled in her eyes",
      ["tears", "eyes", "up", "blood", "emotion"],
      { grammar: "verb" }),
  ],
  bay: [
    sense("alcove", "alcove or compartment",
      "a recessed part of a room or structure, as in a loading bay or a window bay",
      ["loading", "window", "cargo", "trucks", "sick", "engine"],
      { spatial: true }),
    sense("verb-bark", "verb: bark or howl",
      "to bark or howl, or to hold at bay, as in hounds baying at the moon",
      ["hounds", "dogs", "moon", "howling", "at", "kept", "held"],
      { grammar: "verb" }),
    sense("bay-leaf", "bay leaf or tree",
      "the aromatic leaf used in cooking, from the bay tree",
      ["leaf", "leaves", "soup", "stew", "laurel", "dried"]),
  ],
  port: [
    sense("wine", "fortified wine",
      "a sweet fortified wine, as in a glass of port after dinner",
      ["glass", "wine", "dinner", "bottle", "ruby", "tawny"]),
    sense("computer-socket", "computer socket",
      "a socket where a cable connects, as in a charging port",
      ["charging", "cable", "usb", "plug", "computer", "phone"],
      { spatial: true }),
    sense("left-side", "left side of a ship",
      "the left side of a ship facing forward, set against starboard",
      ["starboard", "ship", "side", "bow", "turned"],
      { spatial: true }),
    sense("verb-carry", "verb: carry or convert",
      "to carry, or to convert software, as in port the game to phones",
      ["game", "software", "phones", "code", "app"],
      { grammar: "verb" }),
  ],
  harbor: [
    sense("verb-hold", "verb: hold or shelter",
      "to hold a feeling, or to give shelter, as in harbor a grudge or harbor fugitives",
      ["grudge", "resentment", "doubts", "fugitives", "secret", "hope"],
      { grammar: "verb" }),
  ],
  channel: [
    sense("broadcast", "broadcast channel",
      "a television or streaming channel, as in change the channel",
      ["television", "tv", "change", "watch", "news", "remote", "streaming"]),
    sense("verb-direct", "verb: direct along a course",
      "to direct something along a course, as in channel anger into work",
      ["anger", "energy", "funds", "into", "work", "effort"],
      { grammar: "verb" }),
  ],
  pool: [
    sense("game", "cue game",
      "the cue game played on a cloth table, as in a game of pool",
      ["game", "cue", "balls", "table", "rack", "hall"]),
    sense("shared-fund", "shared fund or group",
      "a shared supply or group, as in a pool of candidates or a car pool",
      ["candidates", "car", "money", "resources", "talent", "of"]),
    sense("verb-combine", "verb: combine resources",
      "to combine resources, as in pool their savings",
      ["savings", "money", "resources", "efforts", "knowledge"],
      { grammar: "verb" }),
  ],
  current: [
    sense("adjective-present", "present-day (adjective)",
      "belonging to the present time, as in current events or the current address",
      ["events", "address", "situation", "news", "year", "status"],
      { grammar: "adjective" }),
    sense("electric-flow", "electric flow",
      "electricity moving through a wire, as in alternating current",
      ["electric", "alternating", "direct", "wire", "voltage", "amps"]),
  ],
  drive: [
    sense("verb-travel", "verb: travel by vehicle",
      "to travel in or operate a vehicle, as in drive to town",
      ["car", "town", "home", "truck", "road", "slowly", "hours"],
      { grammar: "verb" }),
    sense("motivation", "motivation or campaign",
      "inner push, or an organized campaign, as in a drive to succeed or a food drive",
      ["succeed", "food", "fundraising", "ambition", "success", "donation"]),
    sense("computer-drive", "computer drive",
      "a storage device in a computer, as in a hard drive",
      ["hard", "disk", "computer", "files", "storage", "usb"],
      { spatial: true }),
    sense("doctor-abbreviation", "doctor (abbreviation look-alike)",
      "a doctor's title when Dr. stands before a name, as in Dr. Lee",
      ["lee", "smith", "patel", "garcia", "brown", "said"],
      { surfaces: ["dr"], grammar: "name" }),
  ],
  track: [
    sense("music", "recorded song",
      "one recorded song or piece, as in the first track on the album",
      ["album", "song", "first", "listened", "playlist", "recorded"]),
    sense("verb-follow", "verb: follow",
      "to follow the course of something, as in track the storm or track spending",
      ["storm", "spending", "progress", "package", "animal", "phone"],
      { grammar: "verb" }),
    sense("race-course", "race course",
      "a prepared course for racing or running, as in run on the track",
      ["run", "race", "racing", "horses", "laps", "field"],
      { spatial: true }),
  ],
  way: [
    sense("method", "method or manner",
      "a method or manner of doing, as in a way to fix it or the way she sings",
      ["fix", "sings", "do", "make", "best", "only", "right", "wrong"]),
    sense("distance-away", "far (adverb)",
      "far in informal dress, as in way over there or way too much",
      ["over", "too", "much", "back", "beyond"],
      { spatial: true, grammar: "adverb" }),
  ],
  route: [
    sense("verb-send-along", "verb: send along a course",
      "to send something along a chosen course, as in route calls to the desk",
      ["calls", "traffic", "packets", "desk", "through"],
      { grammar: "verb" }),
  ],
  bridge: [
    sense("card-game", "card game",
      "the card game played in partnerships, as in an evening of bridge",
      ["cards", "game", "partner", "bid", "trump", "evening"]),
    sense("dental", "dental bridge",
      "a fixed replacement for missing teeth, as in the dentist fitted a bridge",
      ["dentist", "teeth", "tooth", "fitted", "crown"]),
    sense("verb-span", "verb: span a gap",
      "to span or close a gap, as in bridge the divide between them",
      ["gap", "divide", "difference", "between", "cultures", "generations"],
      { grammar: "verb" }),
    sense("ship-command", "ship's command deck",
      "the raised platform from which a ship is commanded",
      ["ship", "captain", "helm", "officer", "deck"],
      { spatial: true }),
  ],
  platform: [
    sense("software-or-stage", "software or public stage",
      "a software base, or a public position to speak from, as in a streaming platform",
      ["streaming", "software", "users", "online", "speech", "party", "app"],
      { spatial: true }),
    sense("political-program", "political program",
      "the stated program of a party or candidate, as in run on a platform of repairs",
      ["party", "candidate", "run", "election", "policy", "repairs"]),
  ],
  dock: [
    sense("verb-moor-or-deduct", "verb: moor or deduct",
      "to moor a ship, or to deduct pay, as in dock at dawn or dock his wages",
      ["ship", "dawn", "wages", "pay", "boat", "harbor", "harbour"],
      { grammar: "verb" }),
    sense("court-enclosure", "court enclosure",
      "the enclosure in a courtroom where an accused person stands",
      ["accused", "courtroom", "judge", "trial", "stand"],
      { spatial: true }),
  ],
  passage: [
    sense("text-stretch", "stretch of text or music",
      "a stretch of writing or music, as in a passage from the novel",
      ["novel", "book", "read", "music", "quoted", "chapter", "text"]),
    sense("passing-through", "passing through",
      "the act of passing, or a journey by sea, as in safe passage or book passage",
      ["safe", "book", "booked", "ship", "time", "years"],
      { spatial: true }),
  ],
  crossing: [
    sense("verb-form", "verb form of cross",
      "the -ing form of cross, as in crossing the street she waved",
      ["street", "road", "river", "she", "he", "they", "carefully"],
      { grammar: "verb" }),
  ],
  corner: [
    sense("verb-trap", "verb: trap",
      "to trap someone or something, as in corner the market or corner a rat",
      ["market", "rat", "him", "her", "cat", "finally"],
      { grammar: "verb" }),
    sense("difficult-position", "difficult position",
      "a tight spot in figurative dress, as in paint yourself into a corner",
      ["paint", "yourself", "tight", "backed", "into"]),
  ],
  block: [
    sense("verb-obstruct", "verb: obstruct",
      "to obstruct or stop, as in block the door or block a call",
      ["door", "call", "road", "view", "shot", "number", "sun"],
      { grammar: "verb" }),
    sense("solid-piece", "solid piece",
      "a solid piece of material, as in a block of ice or a chopping block",
      ["ice", "wood", "stone", "chopping", "cheese", "concrete"],
      { spatial: true }),
    sense("building-block", "building block",
      "one piece in a larger structure, real or figurative, as in building blocks",
      ["building", "blocks", "toy", "stacked", "tower"]),
  ],
  step: [
    sense("action-stage", "stage in a process",
      "one stage in a process, as in the first step or step by step",
      ["first", "next", "process", "instructions", "by", "final", "take"]),
    sense("verb-tread", "verb: tread",
      "to move a foot or tread, as in step back or step on a stone",
      ["back", "forward", "on", "into", "aside", "carefully", "stone"],
      { grammar: "verb" }),
    sense("pace-stride", "stride or pace",
      "a stride, or the sound of walking, as in heard steps on the stairs",
      ["heard", "footsteps", "pace", "stride", "quick", "slow"],
      { spatial: true }),
  ],
  foot: [
    sense("body-part", "body part",
      "the end of a leg, as in her left foot or bare feet",
      ["left", "right", "bare", "shoe", "toe", "ankle", "hurt", "feet"]),
    sense("base-of-thing", "base of a thing",
      "the base or lowest part, as in the foot of the bed or the foot of the page",
      ["bed", "page", "stairs", "mountain", "hill", "table"],
      { spatial: true }),
  ],
  edge: [
    sense("advantage", "advantage",
      "a small advantage, as in an edge over rivals or a competitive edge",
      ["rivals", "competitive", "over", "advantage", "slight", "gain"]),
    sense("verb-move-sideways", "verb: move sideways",
      "to move gradually or sideways, as in edge toward the door",
      ["toward", "towards", "closer", "forward", "past", "door"],
      { grammar: "verb" }),
    sense("sharp-side", "sharp side of a blade",
      "the cutting side of a blade, as in the edge of the knife",
      ["knife", "blade", "sharp", "cutting", "sword", "dulled"],
      { spatial: true }),
  ],
  border: [
    sense("verb-adjoin", "verb: adjoin",
      "to adjoin or verge on, as in fields border the river or border on rude",
      ["river", "fields", "rude", "madness", "on", "forest"],
      { grammar: "verb" }),
    sense("decorative-strip", "decorative strip",
      "a decorative strip around an edge, as in a border of flowers on the cloth",
      ["flowers", "cloth", "pattern", "quilt", "garden", "printed"],
      { spatial: true }),
  ],
  frontier: [
    sense("limit-of-knowledge", "limit of knowledge",
      "the edge of what is known or done, as in the frontier of medicine",
      ["medicine", "science", "knowledge", "research", "technology", "new"]),
  ],
  horizon: [
    sense("future-prospect", "future prospect",
      "what lies ahead in figurative dress, as in new horizons or on the horizon",
      ["new", "expand", "broaden", "future", "on", "events"]),
  ],
  entrance: [
    sense("verb-enchant", "verb: enchant",
      "to fill with wonder, as in entranced by the music; the stress moves",
      ["music", "entranced", "beauty", "audience", "spell"],
      { grammar: "verb", surfaces: ["entranced", "entrances"] }),
  ],
  exit: [
    sense("verb-leave", "verb: leave",
      "to leave a place or a program, as in exit the building or exit the app",
      ["building", "app", "stage", "room", "program", "left"],
      { grammar: "verb" }),
    sense("departure", "departure itself",
      "a departure, staged or real, as in make a quiet exit",
      ["quiet", "make", "made", "dramatic", "early", "hasty"],
      { spatial: true }),
  ],
  country: [
    sense("rural-land", "rural land",
      "land outside towns, as in a walk in the country or country roads",
      ["walk", "roads", "air", "cottage", "fields", "life", "side"],
      { spatial: true }),
    sense("music", "country music",
      "the music style of guitars and storytelling, as in a country song",
      ["music", "song", "singer", "guitar", "radio", "album"]),
  ],
  state: [
    sense("condition", "condition",
      "a condition or manner of being, as in a state of repair or state of mind",
      ["repair", "mind", "shock", "emergency", "affairs", "decay"]),
    sense("verb-say", "verb: say formally",
      "to say something formally, as in state your name or state the facts",
      ["name", "facts", "clearly", "purpose", "case", "publicly"],
      { grammar: "verb" }),
    sense("government", "government itself",
      "the government as an institution, as in the state provides schools",
      ["provides", "schools", "power", "separation", "church", "funded"],
      { spatial: true }),
  ],
  land: [
    sense("verb-arrive-or-get", "verb: arrive or get",
      "to come down or ashore, or to get something, as in land at dawn or land a job",
      ["dawn", "job", "plane", "fish", "deal", "safely", "airport"],
      { grammar: "verb" }),
    sense("property", "owned ground",
      "ground held as property, as in buy land or family land",
      ["buy", "bought", "family", "acres", "own", "sold", "deed"],
      { spatial: true }),
  ],
  earth: [
    sense("soil", "soil",
      "soil or ground material, as in dig the earth or a handful of earth",
      ["dig", "handful", "soil", "damp", "smell", "worms", "fresh"],
      { spatial: true }),
    sense("electrical-ground", "electrical ground",
      "a connection to the ground in electrical work, as in an earth wire",
      ["wire", "electrical", "circuit", "grounded", "fault"]),
  ],
  world: [
    sense("society-or-sphere", "society or sphere",
      "human society or one sphere of it, as in the art world or the world of work",
      ["art", "work", "fashion", "business", "sport", "music", "of"]),
    sense("great-amount", "great amount",
      "a very large amount in set phrases, as in a world of difference",
      ["difference", "good", "trouble", "pain", "of"]),
  ],
  realm: [
    sense("sphere", "sphere of activity",
      "a sphere of activity or thought, as in the realm of dreams",
      ["dreams", "possibility", "science", "fantasy", "of", "beyond"]),
  ],
  domain: [
    sense("internet-name", "internet name",
      "a named address space on the internet, as in register a domain",
      ["register", "website", "internet", "name", "dns", "expired"]),
    sense("field", "field of knowledge",
      "a field of knowledge or control, as in the domain of physics",
      ["physics", "knowledge", "expertise", "public", "private", "of"]),
  ],
  habitat: [
    sense("figurative-home", "figurative home ground",
      "the setting someone is at ease in, as in her natural habitat is a bookshop",
      ["natural", "bookshop", "stage", "kitchen", "office", "ease"],
      { spatial: true }),
  ],
  summit: [
    sense("meeting", "leaders' meeting",
      "a meeting of leaders, as in a climate summit ended with a pledge",
      ["climate", "leaders", "pledge", "talks", "ended", "agreement"]),
    sense("highest-point-figurative", "highest point, figurative",
      "the peak of a career or effort, as in the summit of her powers",
      ["career", "powers", "ambition", "reached", "of"]),
  ],
  peak: [
    sense("highest-point-figurative", "highest point, figurative",
      "the highest point of a quantity or season, as in peak hours or peak demand",
      ["hours", "demand", "season", "prices", "traffic", "performance"]),
    sense("verb-reach-top", "verb: reach the top",
      "to reach a highest point, as in sales peaked in June",
      ["sales", "june", "demand", "prices", "peaked", "interest"],
      { grammar: "verb" }),
    sense("cap-brim", "cap brim",
      "the brim of a cap, as in shade under the peak of his cap",
      ["cap", "hat", "shade", "eyes", "pulled"]),
  ],
  slope: [
    sense("verb-slant", "verb: slant",
      "to slant up or down, as in the roof slopes to the gutter",
      ["roof", "gutter", "down", "up", "gently", "steeply", "away"],
      { grammar: "verb" }),
  ],
  mine: [
    sense("explosive", "explosive device",
      "an explosive device buried or floating, as in step on a mine",
      ["step", "exploded", "field", "naval", "detector", "buried"]),
    sense("pronoun", "pronoun: belonging to me",
      "the pronoun for what belongs to the speaker, as in the book is mine",
      ["book", "is", "yours", "hers", "his", "ours", "theirs"],
      { grammar: "other" }),
    sense("verb-extract-or-search", "verb: extract or search",
      "to extract minerals, or to search data, as in mine coal or mine the archive",
      ["coal", "gold", "data", "archive", "records", "copper"],
      { grammar: "verb" }),
  ],
  place: [
    sense("verb-put", "verb: put or rank",
      "to put something somewhere, or to rank, as in place the cup here or place third",
      ["cup", "third", "second", "order", "bet", "blame", "trust"],
      { grammar: "verb" }),
    sense("rank-position", "rank or seat",
      "a rank, seat, or setting at a table, as in take your place or a place at the table",
      ["table", "seat", "take", "took", "setting", "first", "second"],
      { spatial: true }),
    sense("home-dwelling", "someone's home",
      "a person's home in informal dress, as in come over to my place",
      ["my", "your", "her", "his", "over", "come", "dinner"],
      { spatial: true }),
  ],
  space: [
    sense("outer-space", "outer space",
      "the region past the atmosphere, as in travel in space or a space station",
      ["station", "travel", "rocket", "orbit", "astronaut", "telescope"],
      { spatial: true }),
    sense("gap-blank", "gap or blank",
      "a gap or blank area, as in a space between words or leave a space",
      ["between", "words", "leave", "blank", "line", "parking", "typed"],
      { spatial: true }),
    sense("verb-separate", "verb: set apart",
      "to set things apart, as in space the chairs evenly",
      ["chairs", "evenly", "out", "apart", "plants", "rows"],
      { grammar: "verb" }),
    sense("personal-room", "personal room",
      "room to be oneself, as in give her space or need my space",
      ["give", "need", "personal", "breathing", "own", "head"],
      { spatial: true }),
  ],
  spot: [
    sense("mark", "mark or stain",
      "a small mark or stain, as in a spot of ink on the cuff",
      ["ink", "cuff", "stain", "shirt", "blood", "grease"]),
    sense("verb-notice", "verb: notice",
      "to notice or pick out, as in spot a deer in the trees",
      ["deer", "difference", "error", "bird", "trees", "quickly"],
      { grammar: "verb" }),
    sense("difficult-position", "difficult position",
      "a tight position in set phrases, as in put her on the spot",
      ["put", "on", "tight", "difficult", "awkward"]),
  ],
  site: [
    sense("website", "website",
      "a website in shortening, as in the site crashed at noon",
      ["website", "crashed", "online", "page", "visitors", "link"],
      { spatial: true }),
    sense("verb-place", "verb: place",
      "to place something in a position, as in site the shed near the fence",
      ["shed", "fence", "turbines", "near", "carefully"],
      { grammar: "verb" }),
  ],
  position: [
    sense("job-or-stance", "job or stance",
      "a job, or a stance on an issue, as in a position at the bank or her position on taxes",
      ["job", "bank", "taxes", "issue", "apply", "senior", "official"]),
    sense("verb-arrange", "verb: arrange",
      "to arrange something in place, as in position the lamp by the chair",
      ["lamp", "chair", "carefully", "camera", "hands"],
      { grammar: "verb" }),
  ],
  point: [
    sense("tip", "tip",
      "a sharp or pointed end, as in the point of the needle",
      ["needle", "pencil", "knife", "sharp", "sword", "pin"],
      { spatial: true }),
    sense("argument-or-purpose", "argument or purpose",
      "the main idea or purpose, as in the point of the story or make a point",
      ["story", "make", "made", "argument", "purpose", "whole", "good"]),
    sense("score-unit", "score unit",
      "a unit of scoring, as in win by three points",
      ["win", "three", "score", "game", "points", "lead"]),
    sense("verb-indicate", "verb: indicate",
      "to indicate with a finger or sign, as in point at the map",
      ["at", "map", "finger", "sign", "toward", "towards"],
      { grammar: "verb" }),
  ],
  area: [
    sense("subject-area", "subject area",
      "a subject or field, as in an area of research or gray areas of law",
      ["research", "law", "gray", "grey", "expertise", "study", "concern"]),
    sense("surface-measure", "surface measure",
      "the size of a surface, as in an area of twelve square meters",
      ["square", "meters", "metres", "feet", "calculate", "surface"],
      { spatial: true }),
  ],
  center: [
    sense("institution", "institution or complex",
      "an institution or complex for an activity, as in a sports center or a shopping center",
      ["sports", "shopping", "community", "health", "arts", "convention"],
      { spatial: true }),
    sense("verb-focus", "verb: focus or place centrally",
      "to focus on, or to place in the middle, as in center the picture",
      ["picture", "attention", "clay", "wheel", "around", "on"],
      { grammar: "verb" }),
    sense("political-middle", "political middle",
      "the middle ground in politics, as in move to the center",
      ["politics", "voters", "party", "move", "moderate", "ground"]),
  ],
  middle: [
    sense("adjective-central", "central (adjective)",
      "central in a sequence or body, as in the middle child or middle age",
      ["child", "age", "name", "finger", "school", "class"],
      { grammar: "adjective" }),
  ],
  side: [
    sense("team-or-opinion", "team or opinion",
      "one party in a contest or argument, as in take sides or the other side of the debate",
      ["take", "took", "debate", "argument", "team", "winning", "other"]),
    sense("body-side", "side of a body",
      "the flank of a body, as in a pain in her side",
      ["pain", "ribs", "her", "his", "left", "right", "stitch"],
      { spatial: true }),
    sense("verb-agree", "verb: agree with",
      "to agree with one party, as in side with the tenants",
      ["with", "tenants", "against", "always", "brother"],
      { grammar: "verb" }),
  ],
  end: [
    sense("finish", "finish",
      "the finish of a stretch or activity, as in the end of the film",
      ["film", "book", "day", "story", "war", "meeting", "finally"]),
    sense("verb-finish", "verb: finish",
      "to finish, as in end the call or the road ends here",
      ["call", "meeting", "here", "finally", "relationship", "war"],
      { grammar: "verb" }),
    sense("purpose", "purpose",
      "a purpose or aim, as in a means to an end",
      ["means", "purpose", "aim", "justify", "own"]),
  ],
  top: [
    sense("lid-or-garment", "lid or garment",
      "a lid, or a garment for the upper body, as in the top of the jar or a silk top",
      ["jar", "bottle", "silk", "wore", "lid", "screw"],
      { spatial: true }),
    sense("highest-rank", "highest rank",
      "the highest rank or place in a list, as in top of the class",
      ["class", "list", "charts", "seller", "student", "rank"]),
    sense("verb-exceed", "verb: exceed",
      "to exceed or cap, as in top the previous record",
      ["record", "previous", "sales", "offer", "bid"],
      { grammar: "verb" }),
  ],
  bottom: [
    sense("buttocks", "buttocks",
      "the buttocks in everyday dress, as in fall on your bottom",
      ["fall", "fell", "sit", "chair", "baby", "pants"]),
    sense("lowest-rank", "lowest rank",
      "the lowest place in a ranking, as in bottom of the class",
      ["class", "list", "league", "rank", "grades", "table"]),
  ],
  front: [
    sense("weather-front", "weather front",
      "a boundary between air masses, as in a cold front crossing the county",
      ["cold", "warm", "weather", "rain", "storm", "air", "crossing"],
      { spatial: true }),
    sense("facade-or-cover", "facade or cover",
      "a false appearance, or an organized cover, as in a front for the operation",
      ["operation", "cover", "false", "brave", "shop", "organization"],
      { spatial: true }),
    sense("verb-face", "verb: face onto",
      "to face onto, as in houses front the square",
      ["square", "street", "river", "houses", "onto"],
      { grammar: "verb" }),
  ],
  back: [
    sense("body-part", "body part",
      "the rear surface of a body, as in a pain in her back",
      ["pain", "her", "his", "spine", "shoulders", "ache", "straight"],
      { spatial: true }),
    sense("adverb-return", "return (adverb)",
      "returning or in return, as in come back or give it back",
      ["come", "came", "give", "gave", "go", "went", "bring", "call"],
      { spatial: true, grammar: "adverb" }),
    sense("verb-support", "verb: support",
      "to support someone or something, as in back the plan or back her claim",
      ["plan", "claim", "candidate", "team", "financially", "proposal"],
      { grammar: "verb" }),
  ],
  left: [
    sense("departed", "departed",
      "the past of leave, as in she left at dawn or nothing left",
      ["she", "he", "they", "dawn", "nothing", "early", "home", "room"],
      { grammar: "verb" }),
    sense("political-left", "political left",
      "the left in politics, as in parties of the left",
      ["parties", "politics", "wing", "voters", "government"]),
  ],
  right: [
    sense("correct-or-entitlement", "correct, or an entitlement",
      "correct, or a legal entitlement, as in the right answer or the right to vote",
      ["answer", "vote", "wrong", "legal", "human", "speak", "thing"],
      { grammar: "adjective" }),
    sense("adverb-exactly", "exactly (adverb)",
      "exactly or immediately, as in right here or right now",
      ["here", "now", "away", "there", "behind", "beside"],
      { spatial: true, grammar: "adverb" }),
  ],
  north: [
    sense("adjective-northern", "northern (adjective)",
      "belonging to the north part, as in the north door or north winds",
      ["door", "winds", "wind", "wall", "shore", "side", "end"],
      { spatial: true, grammar: "adjective" }),
  ],
  south: [
    sense("adjective-southern", "southern (adjective)",
      "belonging to the south part, as in the south door or south winds",
      ["door", "winds", "wind", "wall", "shore", "side", "end"],
      { spatial: true, grammar: "adjective" }),
  ],
  east: [
    sense("adjective-eastern", "eastern (adjective)",
      "belonging to the east part, as in the east door or east winds",
      ["door", "winds", "wind", "wall", "shore", "side", "end"],
      { spatial: true, grammar: "adjective" }),
  ],
  west: [
    sense("adjective-western", "western (adjective)",
      "belonging to the west part, as in the west door or west winds",
      ["door", "winds", "wind", "wall", "shore", "side", "end"],
      { spatial: true, grammar: "adjective" }),
  ],
  here: [
    sense("discourse", "discourse marker",
      "a word that presents or points in talk, as in here is the letter",
      ["is", "are", "letter", "thing", "look", "now"],
      { grammar: "other" }),
  ],
  there: [
    sense("existential", "existential there",
      "the there that presents existence rather than a place, as in there is a letter",
      ["is", "are", "was", "were", "seems", "remains"],
      { grammar: "other" }),
  ],
  inside: [
    sense("inner-part", "inner part",
      "the inner part of a thing, as in the inside of the box",
      ["box", "lid", "cover", "painted", "hollow", "of"],
      { spatial: true }),
    sense("insider-knowledge", "insider knowledge",
      "knowledge from within an organization, as in inside information",
      ["information", "knowledge", "trading", "source", "job"]),
  ],
  outside: [
    sense("outer-part", "outer part",
      "the outer surface or part, as in paint the outside of the door",
      ["paint", "door", "walls", "surface", "of", "clean"],
      { spatial: true }),
    sense("small-chance", "small chance",
      "a small chance in set phrases, as in an outside chance of rain",
      ["chance", "rain", "possibility", "hope", "winning"],
      { grammar: "adjective" }),
  ],
  underground: [
    sense("secret-movement", "secret movement",
      "a secret resistance or hidden culture, as in the underground press",
      ["press", "resistance", "movement", "music", "scene", "railroad"],
      { spatial: true }),
    sense("subway", "subway system",
      "a city subway system under its British name, as in take the Underground",
      ["take", "train", "station", "london", "line", "tube"],
      { spatial: true }),
  ],
  downtown: [
    sense("adjective-central", "central (adjective)",
      "belonging to a town or city center, as in a downtown hotel",
      ["hotel", "office", "shops", "streets", "traffic"],
      { spatial: true, grammar: "adjective" }),
  ],
  beyond: [
    sense("afterlife", "the afterlife",
      "what lies past death in set phrases, as in the great beyond",
      ["great", "death", "grave", "life", "world"],
      { spatial: true }),
    sense("past-limit", "past a limit",
      "past a limit of amount or belief, as in beyond repair or beyond doubt",
      ["repair", "doubt", "belief", "control", "measure", "words"],
      { grammar: "preposition" }),
  ],
  within: [
    sense("inside-oneself", "inside oneself",
      "inside one's mind or body, as in peace within or strength within",
      ["peace", "strength", "herself", "himself", "mind", "soul"],
      { spatial: true }),
    sense("inside-limit", "inside a limit",
      "inside a limit of time or amount, as in within an hour or within budget",
      ["hour", "budget", "limits", "days", "reason", "reach"],
      { grammar: "preposition" }),
  ],
  above: [
    sense("higher-rank", "higher in rank or amount",
      "higher in rank, amount, or quality, as in above average or above suspicion",
      ["average", "suspicion", "reproach", "rank", "others", "all"],
      { grammar: "preposition" }),
  ],
  below: [
    sense("lower-rank", "lower in rank or amount",
      "lower in rank, amount, or quality, as in below average or below freezing",
      ["average", "freezing", "zero", "rank", "others", "level"],
      { grammar: "preposition" }),
  ],
  behind: [
    sense("late-or-supporting", "late, or supporting",
      "late against a schedule, or supporting, as in behind schedule or behind her decision",
      ["schedule", "decision", "rent", "payments", "work", "fully"],
      { grammar: "preposition" }),
  ],
  ahead: [
    sense("in-future", "in the future",
      "in the time to come, as in the years ahead or plan ahead",
      ["years", "plan", "days", "future", "months", "look"],
      { grammar: "adverb" }),
  ],
  somewhere: [
    sense("approximate-amount", "approximate amount",
      "near a quantity in informal dress, as in somewhere around fifty",
      ["around", "fifty", "between", "near", "about"],
      { grammar: "adverb" }),
  ],
  ground: [
    sense("reason", "reason or basis",
      "a reason or basis, as in grounds for divorce or on moral grounds",
      ["divorce", "moral", "legal", "for", "on", "grounds", "appeal"]),
    sense("verb-punish-or-stop", "verb: punish or keep from flying",
      "to punish a child by keeping them in, or to keep aircraft from flying",
      ["child", "week", "flights", "planes", "weather", "grounded"],
      { grammar: "verb" }),
    sense("electrical-ground", "electrical ground",
      "a connection to the earth in electrical work, as in a ground wire",
      ["wire", "electrical", "circuit", "fault", "grounded"]),
  ],
  sky: [
    sense("verb-hit-high", "verb: hit high",
      "to hit a ball high into the air, in sports telling",
      ["ball", "shot", "catch", "high", "skied"],
      { grammar: "verb" }),
  ],
  air: [
    sense("broadcast", "broadcast",
      "radio or television transmission, as in on the air or go to air",
      ["radio", "television", "broadcast", "live", "show", "waves"]),
    sense("manner", "manner or appearance",
      "a manner or appearance, as in an air of mystery",
      ["mystery", "confidence", "authority", "of", "gave", "put"]),
    sense("tune", "tune",
      "a melody in older dress, as in a folk air on the fiddle",
      ["folk", "fiddle", "melody", "tune", "played"]),
  ],
  open: [
    sense("adjective-not-closed", "not closed (adjective)",
      "not closed or not settled, as in an open door or an open question",
      ["door", "window", "question", "book", "eyes", "mouth", "wound"],
      { grammar: "adjective" }),
    sense("verb-unclose", "verb: unclose or begin",
      "to unclose something, or to begin, as in open the gate or open a shop",
      ["gate", "door", "shop", "book", "eyes", "account", "meeting"],
      { grammar: "verb" }),
  ],
  dark: [
    sense("adjective-unlit", "unlit or deep-colored (adjective)",
      "with little light, or deep in color, as in a dark room or dark hair",
      ["room", "hair", "eyes", "night", "wood", "blue", "clouds"],
      { grammar: "adjective" }),
  ],
  distance: [
    sense("emotional-distance", "emotional distance",
      "coolness or separation between people, as in a distance grew between them",
      ["grew", "between", "emotional", "cold", "kept", "felt"]),
    sense("verb-distance", "verb: separate oneself",
      "to separate oneself from something, as in distance herself from the claim",
      ["herself", "himself", "themselves", "claim", "remarks", "from"],
      { grammar: "verb" }),
  ],
  background: [
    sense("personal-history", "personal history",
      "a person's origins and experience, as in a background in music",
      ["music", "family", "education", "experience", "check", "in"]),
    sense("context", "context behind events",
      "the context behind events, as in background to the dispute",
      ["dispute", "story", "information", "noise", "music", "to"]),
  ],
  foreground: [
    sense("verb-emphasize", "verb: emphasize",
      "to bring something to the front of attention, as in foreground the voices",
      ["voices", "issue", "theme", "attention", "story"],
      { grammar: "verb" }),
  ],
  mall: [
    sense("promenade", "promenade",
      "a shaded public walk, in older dress, as in stroll along the mall",
      ["stroll", "walk", "trees", "promenade", "along"],
      { spatial: true }),
  ],
  "living room": [
    sense("room-itself", "the room itself (second place reading)",
      "the same room named as furniture space rather than gathering space, a distinction of emphasis only",
      ["sofa", "chairs", "television", "tv", "rug", "lamp"],
      { spatial: true }),
  ],
  "ground floor": [
    sense("early-opportunity", "early opportunity",
      "an early chance to join something, as in get in on the ground floor",
      ["get", "in", "on", "investment", "company", "opportunity", "early"],
      { gate: { preceding: ["on", "the"] } }),
  ],
  "main street": [
    sense("small-town-life", "small-town life",
      "ordinary small-town commerce and opinion, as in what Main Street thinks",
      ["thinks", "businesses", "shops", "values", "america", "voters"],
      { spatial: true }),
  ],
  "dead end": [
    sense("figurative-stop", "figurative stop",
      "a course with no future, as in a dead-end job or a dead end in the inquiry",
      ["job", "inquiry", "career", "investigation", "lead", "relationship"]),
  ],
  "city center": [
    sense("downtown-district", "downtown district (second place reading)",
      "the central district as an administrative or shopping zone, a distinction of emphasis only",
      ["shops", "offices", "traffic", "parking", "council"],
      { spatial: true }),
  ],
  street: [
    sense("saint-abbreviation", "saint (abbreviation look-alike)",
      "a saint's title when St. stands before a name, as in St. Mary",
      ["mary", "paul", "john", "anne", "francis", "louis"],
      { surfaces: ["st"], grammar: "name" }),
  ],
  fort: [
    sense("feet-abbreviation", "feet (abbreviation look-alike)",
      "feet as a unit when ft follows a number, as in 6 ft tall",
      ["tall", "long", "wide", "high", "deep", "inches"],
      { surfaces: ["ft"], spatial: true }),
  ],
  mountain: [
    sense("mount-abbreviation", "mount (abbreviation look-alike)",
      "mount in a proper name when Mt. stands before it, as in Mt. Rainier",
      ["rainier", "everest", "fuji", "blanc", "hood", "shasta"],
      { surfaces: ["mt"], spatial: true, grammar: "name" }),
  ],
};

/** Spellings that also serve as given names or surnames. */
const NAMEABLE: ReadonlySet<string> = new Set([
  "brook", "cliff", "dale", "glen", "heath", "lane", "meadow",
  "river", "shore", "field", "forest", "garden", "harbor",
  "bay", "chase", "hunter", "stone", "ridge", "summit",
  "valley", "willow", "haven", "sky",
]);

const NAME_SENSE = sense(
  "given-name", "given name or surname",
  "a person's name spelled like the place word, when the capital letter is doing name work",
  ["said", "arrived", "smiled", "laughed", "asked", "walked",
   "nodded", "waved", "called", "wrote"],
  { grammar: "name", capitalization: "capitalized" },
);

// ---------------------------------------------------------------------------
// Authored catalog tables
// ---------------------------------------------------------------------------

interface EntrySpec {
  display: string;
  kind: PlaceWordKind;
  gloss: string;
  scale?: PlaceScale;
  enclosure?: PlaceEnclosure;
  setting?: PlaceSetting;
  register?: PlaceRegister;
  grammar?: PlaceGrammar;
  variants?: readonly string[];
  abbrev?: readonly string[];
  /** Plural form to add as a variant; true builds it regularly. */
  plural?: boolean | string;
  head?: string | null;
  senseId?: string;
  senseLabel?: string;
  spatialCues?: readonly string[];
  note?: string;
}

type SpecTuple =
  | readonly [string, string]
  | readonly [string, string, Partial<EntrySpec>];

const KIND_DEFAULTS: Record<PlaceWordKind, {
  scale: PlaceScale; enclosure: PlaceEnclosure;
  setting: PlaceSetting;
}> = {
  interior: { scale: "room", enclosure: "enclosed", setting: "indoor" },
  dwelling: { scale: "building", enclosure: "enclosed", setting: "mixed" },
  building: { scale: "building", enclosure: "enclosed", setting: "mixed" },
  settlement: { scale: "settlement", enclosure: "open", setting: "outdoor" },
  landscape: { scale: "landscape", enclosure: "open", setting: "outdoor" },
  waterscape: { scale: "landscape", enclosure: "open", setting: "waterside" },
  route: { scale: "local", enclosure: "linear", setting: "outdoor" },
  boundary: { scale: "local", enclosure: "threshold", setting: "mixed" },
  region: { scale: "regional", enclosure: "open", setting: "outdoor" },
  relative: { scale: "unspecified", enclosure: "unspecified",
    setting: "unspecified" },
};

function specs(kind: PlaceWordKind, rows: readonly SpecTuple[]): EntrySpec[] {
  return rows.map(([display, gloss, extra]) => ({
    display, gloss, kind, ...(extra ?? {}),
  }));
}

const CATALOG_SPECS: EntrySpec[] = [
  ...specs("interior", [
    ["room", "an enclosed stretch inside a building, set apart by walls for living, working, or sleeping"],
    ["kitchen", "the room where food is cooked and often where a household gathers around heat and talk"],
    ["bedroom", "a room set aside for sleeping, with a bed as its anchor and privacy as its custom"],
    ["bathroom", "a room with washing and toilet fittings, plumbed and tiled against water"],
    ["living room", "the shared room of a dwelling, arranged for sitting, talking, and receiving guests", { head: "room" }],
    ["dining room", "a room set aside for meals at a table, between kitchen work and company manners", { head: "room" }],
    ["hallway", "a narrow inside passage joining rooms, made for passing rather than staying", { enclosure: "linear" }],
    ["corridor", "a long inside passage with doors along it, in houses, schools, hospitals, and trains", { enclosure: "linear", register: "formal" }],
    ["hall", "a large room for gathering, or an entry passage in a house, depending on the building", { scale: "building" }],
    ["attic", "the space under a pitched roof, reached by stairs or a ladder and given to storage and dust", { setting: "elevated" }],
    ["basement", "the lowest floor of a building, partly or wholly below ground level", { setting: "underground" }],
    ["cellar", "an underground room for storage, wine, or shelter, cooler than the rooms above", { setting: "underground" }],
    ["closet", "a small enclosed space for clothes or stored things, barely room to stand in", { scale: "intimate" }],
    ["pantry", "a small room or cupboard space where food and dishes are kept near a kitchen", { scale: "intimate" }],
    ["nursery", "a room set aside for a baby or small children, and also a place where young plants are raised"],
    ["study", "a quiet room set aside for reading, writing, and desk work away from household traffic"],
    ["den", "a small informal room for relaxing or working, furnished for one person's comfort"],
    ["lobby", "the entry space of a hotel, theater, or office building, where arrivals wait and orient themselves", { scale: "building", enclosure: "semi-enclosed" }],
    ["foyer", "an entrance hall in a house or theater, the first inside stretch a guest crosses", { enclosure: "threshold", register: "formal" }],
    ["chamber", "a room in older or formal dress, from a council chamber to a bedchamber in a castle", { register: "literary" }],
    ["gallery", "a long room or passage for showing art, or a raised seating level in a hall", { scale: "building" }],
    ["stairwell", "the vertical shaft a staircase climbs through, open from floor to floor", { enclosure: "linear", setting: "elevated" }],
    ["landing", "the flat platform where a staircase turns or arrives at a floor", { enclosure: "threshold" }],
    ["porch", "a roofed platform at a house entrance, semi-enclosed between street and door", { enclosure: "semi-enclosed", setting: "mixed" }],
    ["balcony", "a platform projecting from an upper wall, railed and open to the air", { enclosure: "semi-enclosed", setting: "elevated" }],
    ["terrace", "a flat outdoor platform beside or above a building, paved for sitting and looking out", { enclosure: "semi-enclosed", setting: "outdoor" }],
    ["patio", "a paved outdoor area beside a house, furnished for meals and evenings outside", { enclosure: "semi-enclosed", setting: "outdoor" }],
    ["deck", "a flat outdoor platform of boards beside a house, raised a step or more above the ground", { enclosure: "semi-enclosed", setting: "outdoor" }],
    ["roof", "the covering structure over a building, and the surface a person can stand on above the rooms", { enclosure: "threshold", setting: "elevated" }],
    ["ceiling", "the upper inside surface of a room, the lid a lamp hangs from", { enclosure: "threshold" }],
    ["floor", "the lower inside surface of a room, walked on and furnished from", { enclosure: "threshold" }],
    ["story", "one level of a building counted upward, as in a three-story house", { variants: ["storey"], scale: "building" }],
    ["office", "a room or suite where desk work, meetings, and paperwork happen"],
    ["studio", "a room set aside for making art, music, or broadcasts, lit and equipped for the work"],
    ["workshop", "a room or building where things are made and repaired with tools and benches"],
    ["greenhouse", "a glass-walled building or room where plants are grown under shelter and light", { enclosure: "semi-enclosed", setting: "mixed" }],
    ["garage", "a building or room where a vehicle is kept, often attached to a house", { scale: "building" }],
    ["cell", "a small bare room for one prisoner or one monk, built for confinement or prayer", { scale: "intimate" }],
    ["ward", "a division of a hospital where patients of one kind are kept and tended", { scale: "building" }],
    ["suite", "a set of connected rooms let together, in a hotel or an office building", { scale: "building" }],
    ["elevator", "a moving cabin in a shaft that carries people between floors of a building", { enclosure: "linear", setting: "elevated" }],
    ["lift", "a moving cabin between floors under its British name, and a ride in everyday dress", { enclosure: "linear", setting: "elevated" }],
    ["fireside", "the space beside a fireplace, warmed and lit by the hearth", { scale: "intimate", register: "literary" }],
    ["bedside", "the space beside a bed, where a visitor sits or a lamp stands", { scale: "intimate" }],
    ["premises", "the building and land a business or household occupies, in formal and legal dress", { scale: "building", register: "formal", plural: false }],
  ]),
  ...specs("dwelling", [
    ["home", "the dwelling a person belongs to and returns to, carrying belonging beside its walls", { senseId: "dwelling", senseLabel: "dwelling" }],
    ["house", "a building made for a household to live in, with rooms under one roof", { senseId: "dwelling", senseLabel: "dwelling" }],
    ["cottage", "a small house, often in the country, with a garden and a low roof"],
    ["cabin", "a small simple house of wood, in woods or mountains or aboard a ship in another sense", { scale: "room" }],
    ["apartment", "a dwelling unit inside a larger building, with its own rooms behind one door", { abbrev: ["Apt"] }],
    ["flat", "a dwelling unit on one level inside a larger building, under its British name"],
    ["mansion", "a large imposing house, built to display wealth as much as to shelter a family", { register: "formal" }],
    ["villa", "a large country house or a holiday dwelling, with grounds around it", { register: "literary" }],
    ["hut", "a small rough shelter of simple materials, for one person or a short stay", { scale: "intimate" }],
    ["tent", "a portable shelter of cloth over poles, pitched for a night or a season", { scale: "intimate", enclosure: "semi-enclosed", setting: "outdoor" }],
    ["shelter", "a structure or place that protects from weather or danger, from a bus shelter to a refuge"],
    ["lodge", "a house in the country for guests or hunters, or a gatekeeper's cottage at an estate entrance"],
    ["farmhouse", "the main house on a farm, where the farming household lives among its barns and fields"],
    ["townhouse", "a tall narrow house in a row, sharing walls with neighbors on both sides"],
    ["bungalow", "a low house of one story, often with a wide porch and a shallow roof"],
    ["duplex", "a building divided into two dwellings, side by side or one above the other"],
    ["dormitory", "a building or large room where many people sleep, at a school or in a hostel", { scale: "building", register: "formal" }],
    ["residence", "a dwelling in formal dress, from a private residence to an official one", { register: "formal" }],
    ["dwelling", "a place where someone lives, in formal and legal dress for house or flat", { register: "formal" }],
    ["nest", "the structure a bird builds for eggs and young, and by extension a snug sheltered spot", { scale: "intimate", setting: "outdoor" }],
    ["burrow", "a hole or tunnel dug by an animal for shelter, with chambers underground", { scale: "intimate", setting: "underground" }],
    ["hive", "the structure bees live and store honey in, humming with ordered traffic", { scale: "intimate", setting: "outdoor" }],
    ["fort", "a fortified building or enclosed stronghold, walled against attack", { abbrev: ["Ft"], enclosure: "semi-enclosed" }],
    ["haven", "a sheltered place of safety, a harbor in older dress and a refuge in figurative dress", { register: "literary", setting: "mixed" }],
  ]),
  ...specs("building", [
    ["building", "a roofed structure with walls, made for dwelling, work, gathering, or storage", { abbrev: ["Bldg"] }],
    ["school", "a building where children or students are taught, with classrooms and a yard"],
    ["hospital", "a building where the sick and injured are treated and tended in wards"],
    ["library", "a building or room where books are kept for reading and borrowing"],
    ["museum", "a building where objects of art, history, or science are kept and shown"],
    ["theater", "a building where plays and performances are staged before an audience", { variants: ["theatre"] }],
    ["cinema", "a building where films are shown on a large screen to rows of seats"],
    ["warehouse", "a large building for storing goods before they are moved or sold", { scale: "local" }],
    ["factory", "a building where goods are made by machines and the people who tend them", { scale: "local" }],
    ["station", "a building where trains or buses stop for passengers to board and leave"],
    ["airport", "the buildings and runways where aircraft arrive and depart, with terminals for passengers", { scale: "settlement", enclosure: "semi-enclosed" }],
    ["terminal", "the building at the end of a transport route where passengers gather and transfer", { scale: "local" }],
    ["lighthouse", "a tower with a bright light that warns and guides ships along a coast", { setting: "elevated" }],
    ["castle", "a large fortified residence of a ruler or noble, walled and towered against siege", { scale: "local", register: "literary" }],
    ["palace", "the grand residence of a ruler, built for ceremony as much as for living", { scale: "local", register: "formal" }],
    ["temple", "a building set aside for worship and ritual, in many traditions across the world"],
    ["church", "a building set aside for Christian worship, with a nave, pews, and often a tower"],
    ["mosque", "a building set aside for Muslim worship and prayer"],
    ["synagogue", "a building set aside for Jewish worship, study, and gathering"],
    ["market", "a place where goods are bought and sold, from open stalls to a covered hall", { enclosure: "semi-enclosed", setting: "mixed", scale: "local" }],
    ["shop", "a building or room where goods are sold over a counter or from shelves", { scale: "room" }],
    ["store", "a building or room where goods are sold, larger in the telling than a shop", { scale: "room" }],
    ["restaurant", "a building or room where meals are cooked and served to paying guests", { scale: "room" }],
    ["hotel", "a building where travelers pay for rooms and meals by the night", { scale: "local" }],
    ["inn", "a house or small hotel offering lodging and food to travelers, in older dress", { register: "literary" }],
    ["tavern", "a house selling drink and food to the public, in older dress", { register: "archaic" }],
    ["prison", "a building where people are confined under guard as punishment or awaiting trial", { scale: "local" }],
    ["courthouse", "a building where law courts sit and legal records are kept"],
    ["barn", "a large farm building for storing hay and housing animals", { scale: "local" }],
    ["shed", "a small simple building for storage or work, often in a garden", { scale: "room" }],
    ["tower", "a tall narrow building or part of one, rising far above its surroundings", { setting: "elevated" }],
    ["skyscraper", "a very tall building of many stories, a tower of offices or dwellings in a city", { scale: "local", setting: "elevated" }],
    ["stadium", "a large open structure with tiers of seats around a sports field", { scale: "local", enclosure: "semi-enclosed", setting: "outdoor" }],
    ["arena", "an enclosed area with seats around it for sports or performances", { scale: "local", enclosure: "semi-enclosed" }],
    ["gymnasium", "a hall equipped for physical exercise and indoor sports", { scale: "local", register: "formal" }],
    ["headquarters", "the main building or rooms from which an organization is directed", { scale: "local", plural: false }],
    ["mall", "a large enclosed shopping building with stores along indoor walkways", { scale: "local", enclosure: "enclosed", setting: "indoor", senseId: "shopping-building", senseLabel: "shopping building" }],
    ["motel", "a roadside hotel where travelers park beside their rooms", { scale: "local" }],
    ["clinic", "a building or rooms where medical care is given to outpatients"],
    ["gym", "a hall or building equipped for exercise and indoor sports", { scale: "local" }],
    ["bookstore", "a shop where books are sold, with shelves and tables of titles", { scale: "room" }],
    ["bakery", "a shop or building where bread and cakes are baked and sold", { scale: "room" }],
    ["pharmacy", "a shop where medicines are prepared and sold", { scale: "room" }],
    ["court", "an enclosed outdoor area beside a building, paved and walled, as in a courtyard", { scale: "local", enclosure: "semi-enclosed", setting: "outdoor", abbrev: ["Ct"], senseId: "courtyard", senseLabel: "courtyard" }],
    ["courtyard", "an open area enclosed by the walls of a building or by buildings around it", { scale: "local", enclosure: "semi-enclosed", setting: "outdoor" }],
  ]),
  ...specs("settlement", [
    ["village", "a small settlement of houses, smaller than a town, often around a green or a crossroads"],
    ["hamlet", "a very small settlement, a handful of houses without a church or shop of its own", { scale: "local", register: "literary" }],
    ["town", "a settlement larger than a village and smaller than a city, with shops and a main street"],
    ["city", "a large settlement of many people, buildings, and streets under one name and government"],
    ["capital", "the city where a country or region keeps its government", { senseId: "capital-city", senseLabel: "capital city" }],
    ["metropolis", "a very large city, the center of a wide region's trade and culture", { scale: "regional", register: "formal" }],
    ["neighborhood", "a district of a town or city with its own character and familiar streets", { variants: ["neighbourhood"], scale: "local" }],
    ["suburb", "a residential district on the edge of a city, where commuters sleep", { scale: "local" }],
    ["outskirts", "the outer edges of a town or city, where buildings thin into fields", { scale: "local", plural: false }],
    ["port", "a town or harbor where ships load, unload, and shelter", { setting: "waterside", senseId: "harbor-town", senseLabel: "harbor town" }],
    ["camp", "a place where people live in tents or temporary shelters, for a season or a purpose", { scale: "local", enclosure: "semi-enclosed" }],
    ["colony", "a settlement founded by people from elsewhere, or the territory they govern", { scale: "regional" }],
    ["outpost", "a small settlement or station far from the center it serves", { scale: "local", register: "literary" }],
    ["plaza", "an open public square in a town, paved for gathering, markets, and passing through", { scale: "local" }],
    ["square", "an open public area in a town, often with buildings on four sides and a monument", { scale: "local", abbrev: ["Sq"], senseId: "town-square", senseLabel: "town square" }],
    ["town square", "the central open area of a town, where markets, meetings, and ceremonies gather", { scale: "local", head: "square" }],
    ["park", "a public green area in a town for walking, play, and sitting under trees", { scale: "local", senseId: "green", senseLabel: "public green" }],
    ["playground", "an outdoor area equipped for children to play, with swings and climbing frames", { scale: "local" }],
    ["cemetery", "a burial ground where the dead are laid in marked graves among paths and trees", { scale: "local" }],
    ["fairground", "an open area where fairs, shows, and rides are set up for a season", { scale: "local" }],
    ["campus", "the grounds and buildings of a school, university, or company in one place", { scale: "local", enclosure: "semi-enclosed", setting: "mixed" }],
    ["quarter", "a district of a town with its own character, as in the old quarter by the river", { scale: "local", senseId: "district", senseLabel: "district" }],
    ["parking lot", "an open paved area where vehicles are left in marked rows", { scale: "local", head: "lot" }],
    ["bus stop", "a marked place on a street where buses halt for passengers", { scale: "intimate", head: "stop" }],
    ["fire station", "the building where fire crews and engines wait for alarms", { scale: "local", head: "station" }],
    ["police station", "the building where police officers work and reports are made", { scale: "local", head: "station" }],
    ["gas station", "a roadside place where vehicles buy fuel and drivers stop", { scale: "local", enclosure: "semi-enclosed", head: "station" }],
    ["bus station", "a building or yard where buses gather for passengers", { scale: "local", enclosure: "semi-enclosed", setting: "mixed", head: "station" }],
    ["train station", "the building and platforms where trains stop for passengers to board and leave", { scale: "local", enclosure: "semi-enclosed", setting: "mixed", head: "station" }],
  ]),
  ...specs("landscape", [
    ["forest", "a large area thick with trees, where canopy shade governs the ground below"],
    ["woodland", "land covered with trees and undergrowth, softer in the telling than forest"],
    ["wood", "a smaller stretch of trees, a grove or copse in older dress", { scale: "local", register: "literary", senseId: "grove", senseLabel: "grove of trees" }],
    ["grove", "a small group of trees standing together, often planted or sacred", { scale: "local", register: "literary" }],
    ["meadow", "a field of grass and wildflowers, mown for hay or left for grazing", { scale: "local" }],
    ["field", "an open stretch of land, plowed, planted, or grassed, bounded by hedges or fences", { scale: "local", senseId: "open-land", senseLabel: "open land" }],
    ["plain", "a large flat stretch of land with few trees, under a wide sky", { senseId: "flat-land", senseLabel: "flat land" }],
    ["prairie", "a wide flat grassland of the North American interior, treeless to the horizon"],
    ["desert", "a dry region of sand or rock where rain is rare and plants grow sparse", { senseId: "dry-land", senseLabel: "dry land" }],
    ["dune", "a hill of wind-piled sand, at a shore or in a desert, shifting over time", { scale: "local" }],
    ["valley", "low land between hills or mountains, often with a river along its floor"],
    ["canyon", "a deep narrow gorge with steep rock walls, cut by a river over long time"],
    ["gorge", "a narrow steep-sided valley, often with a stream rushing through it", { scale: "local" }],
    ["cliff", "a steep rock face, at a coast or a mountain edge, dropping near vertical", { scale: "local", enclosure: "threshold", setting: "elevated" }],
    ["mountain", "a large natural rise of land, far higher than a hill, often snow-capped", { abbrev: ["Mt"] }],
    ["hill", "a rounded rise of land, higher than the ground around it and lower than a mountain", { scale: "local", setting: "elevated" }],
    ["slope", "ground that slants up or down, the side of a hill or a roof in another telling", { scale: "local", enclosure: "threshold" }],
    ["summit", "the highest point of a mountain or hill, where the climb ends", { scale: "local", setting: "elevated", senseId: "peak", senseLabel: "highest point" }],
    ["peak", "the pointed top of a mountain, sharp against the sky", { scale: "local", setting: "elevated", senseId: "mountain-top", senseLabel: "mountain top" }],
    ["ridge", "a long narrow crest of high land, the spine between two slopes", { enclosure: "linear", setting: "elevated" }],
    ["plateau", "a flat area of high land, table-topped above the country around it", { setting: "elevated" }],
    ["volcano", "a mountain with an opening where lava, ash, and gases erupt from below", { setting: "elevated" }],
    ["glacier", "a slow river of ice moving down a valley, carving rock as it goes", { enclosure: "linear" }],
    ["cave", "a hollow in rock or earth, opening into darkness underground", { scale: "local", enclosure: "enclosed", setting: "underground", senseId: "rock-hollow", senseLabel: "rock hollow" }],
    ["cavern", "a large cave or system of caves, vaulted like a hall underground", { enclosure: "enclosed", setting: "underground", register: "literary" }],
    ["grotto", "a small picturesque cave, often by water or in a garden", { scale: "room", enclosure: "semi-enclosed", setting: "underground", register: "literary" }],
    ["island", "land surrounded by water, from a river islet to a continent-sized shore"],
    ["peninsula", "land nearly surrounded by water, joined to the mainland by a neck"],
    ["beach", "the sandy or pebbly shore where land meets sea or lake, washed by waves", { scale: "local", enclosure: "threshold", setting: "waterside" }],
    ["coast", "the land along the edge of the sea, where shore, cliffs, and harbors alternate", { enclosure: "linear", setting: "waterside" }],
    ["shore", "the land at the edge of a sea, lake, or river, where water meets ground", { scale: "local", enclosure: "threshold", setting: "waterside" }],
    ["marsh", "low wet land with grasses and reeds, flooded at times and soft underfoot", { scale: "local", setting: "waterside" }],
    ["swamp", "wet land with trees standing in still water, shaded and slow", { scale: "local", setting: "waterside" }],
    ["wetland", "land saturated with water, marsh, swamp, and bog under one technical name", { setting: "waterside", register: "technical" }],
    ["tundra", "a cold treeless plain where the ground stays frozen below a thin summer skin"],
    ["jungle", "dense tropical forest, tangled and steaming, hard to pass through"],
    ["rainforest", "a tall dense forest in a region of heavy rain, layered from floor to canopy"],
    ["oasis", "a fertile spot in a desert where water rises and palms grow", { scale: "local" }],
    ["quarry", "a pit where stone, gravel, or slate is cut from the ground", { scale: "local", enclosure: "semi-enclosed", setting: "underground" }],
    ["mine", "a pit or tunnel system where coal, metal, or minerals are dug from the earth", { scale: "local", enclosure: "enclosed", setting: "underground", senseId: "excavation", senseLabel: "excavation" }],
    ["hollow", "a small valley or dip in the ground, sheltered and often wooded", { scale: "local", register: "literary" }],
    ["dell", "a small secluded valley with trees, in literary dress", { scale: "local", register: "literary" }],
    ["glen", "a narrow valley, often with a stream, in Scottish dress", { scale: "local", register: "literary" }],
    ["dale", "a valley, often broad and farmed, in northern English dress", { scale: "local", register: "literary" }],
    ["heath", "open uncultivated land with low shrubs, heather, and poor soil", { scale: "local" }],
    ["moor", "open upland of heather and peat, windswept and sparsely settled"],
    ["garden", "a plot where flowers, vegetables, or herbs are grown and tended", { scale: "local", senseId: "plot", senseLabel: "tended plot" }],
    ["yard", "the ground around a house, grassed and fenced for play and work", { scale: "local", senseId: "house-ground", senseLabel: "ground by a house" }],
    ["grounds", "the land around a large house or institution, kept as lawns, paths, and gardens", { scale: "local", plural: false }],
    ["wilds", "remote uncultivated country far from settlements, in literary dress", { scale: "regional", register: "literary", plural: false }],
    ["heights", "high ground or upper reaches, from city heights to mountain heights", { setting: "elevated", plural: false }],
    ["ground", "the solid surface of the earth outdoors, walked on, dug, and built over", { scale: "local", enclosure: "threshold", senseId: "earth-surface", senseLabel: "earth surface" }],
    ["sky", "the region of air and light above the earth, where clouds, birds, and stars appear", { scale: "planetary", enclosure: "unbounded", setting: "celestial", senseId: "above-earth", senseLabel: "above the earth" }],
    ["seashore", "the land at the edge of the sea, where waves wash sand and rock", { scale: "local", enclosure: "threshold", setting: "waterside" }],
    ["hilltop", "the top of a hill, open to wind and view on every side", { scale: "local", setting: "elevated" }],
    ["mountaintop", "the top of a mountain, where the climb ends in rock, snow, and sky", { scale: "local", setting: "elevated" }],
    ["riverside", "the land along the bank of a river, where paths and willows gather", { scale: "local", enclosure: "linear", setting: "waterside" }],
    ["lakeside", "the land at the edge of a lake, where docks and cabins gather", { scale: "local", enclosure: "threshold", setting: "waterside" }],
    ["seaside", "the land at the edge of the sea, where resorts and promenades gather", { scale: "local", enclosure: "threshold", setting: "waterside" }],
    ["hillside", "the sloping side of a hill, facing sun or weather as it lies", { scale: "local", enclosure: "threshold", setting: "elevated" }],
    ["mountainside", "the sloping flank of a mountain, from treeline to snowline", { enclosure: "threshold", setting: "elevated" }],
    ["roadside", "the strip of ground beside a road, where signs, ditches, and wildflowers stand", { scale: "local", enclosure: "linear" }],
    ["dockside", "the area beside docks where cargo, cranes, and warehouses gather", { scale: "local", setting: "waterside" }],
  ]),
  ...specs("waterscape", [
    ["river", "a large natural stream of water flowing in a channel toward a sea or lake", { enclosure: "linear" }],
    ["stream", "a small flowing body of water, narrower and shallower than a river", { scale: "local", enclosure: "linear" }],
    ["brook", "a small stream, in gentle and literary dress", { scale: "local", enclosure: "linear", register: "literary" }],
    ["creek", "a small stream or a narrow inlet of the sea, depending on the coast", { scale: "local", enclosure: "linear" }],
    ["lake", "a large body of water surrounded by land, still compared with a river"],
    ["pond", "a small body of still water, in a garden, field, or wood", { scale: "local" }],
    ["pool", "a small area of still water, natural or built for swimming", { scale: "local", senseId: "still-water", senseLabel: "still water" }],
    ["reservoir", "an artificial lake where water is stored for a town or for power", { register: "technical" }],
    ["ocean", "one of the great seas covering most of the earth, vast and salt", { scale: "planetary" }],
    ["sea", "a large body of salt water, partly enclosed by land or one of the great oceans", { scale: "regional" }],
    ["bay", "a broad inlet of the sea where the coast curves inward and water calms", { scale: "local", senseId: "inlet", senseLabel: "inlet" }],
    ["gulf", "a large deep inlet of the sea, wider than a bay and cut into a coast", { scale: "regional" }],
    ["harbor", "a sheltered area of water where ships anchor and docks line the shore", { variants: ["harbour"], scale: "local", enclosure: "semi-enclosed" }],
    ["channel", "a narrow stretch of water joining two larger bodies, or the deep part of a river", { enclosure: "linear", senseId: "waterway", senseLabel: "waterway" }],
    ["strait", "a narrow passage of water joining two seas, with land close on both sides", { enclosure: "linear" }],
    ["waterfall", "water falling over a cliff or ledge in a stream or river, white and loud", { scale: "local", enclosure: "threshold" }],
    ["spring", "water rising from the ground at a source, cold and clear from rock", { scale: "local", senseId: "water-source", senseLabel: "water source" }],
    ["well", "a deep hole dug to reach underground water, often walled and roofed at the top", { scale: "intimate", enclosure: "enclosed", setting: "underground", senseId: "water-hole", senseLabel: "water hole" }],
    ["fountain", "a structure where water jets or falls into a basin, in a square or garden", { scale: "local" }],
    ["canal", "an artificial waterway cut for boats, irrigation, or drainage, with locks and towpaths", { enclosure: "linear" }],
    ["lagoon", "a shallow body of salt water separated from the sea by sand or reef", { scale: "local", enclosure: "semi-enclosed" }],
    ["estuary", "the wide mouth of a river where fresh water meets the tide", { enclosure: "threshold" }],
    ["delta", "the fan of land and channels where a river splits before entering a sea or lake", { enclosure: "threshold" }],
    ["reef", "a ridge of rock or coral near the surface of the sea, hazardous to ships", { enclosure: "linear" }],
    ["bank", "the sloping land at the edge of a river or lake, where water meets ground", { scale: "local", enclosure: "threshold", senseId: "river-edge", senseLabel: "river edge" }],
    ["riverbank", "the land along the edge of a river, grassed, muddy, or walled as the place decides", { scale: "local", enclosure: "linear" }],
    ["current", "the flow of water in a river or sea, carrying swimmers and boats along", { enclosure: "linear", senseId: "flow", senseLabel: "flow" }],
    ["depths", "the deep parts of a sea, lake, or forest, far below or far within", { setting: "underground", plural: false, register: "literary" }],
    ["shallows", "the shallow parts of a river, lake, or sea, where the bottom nears the surface", { scale: "local", plural: false }],
    ["tidepool", "a pool of seawater left in rocks when the tide goes out, full of small life", { scale: "intimate" }],
  ]),
  ...specs("route", [
    ["road", "a prepared way between places for vehicles, carts, or walkers, paved or dirt"],
    ["street", "a paved road in a town or city, lined with buildings and sidewalks", { abbrev: ["St"] }],
    ["avenue", "a wide street, often lined with trees or grand buildings", { abbrev: ["Ave"] }],
    ["boulevard", "a wide city street with trees, medians, and room to promenade", { abbrev: ["Blvd"], register: "formal" }],
    ["lane", "a narrow road or street, often in the country or between houses", { abbrev: ["Ln"] }],
    ["alley", "a narrow passage between buildings, for deliveries, bins, and shortcuts", { enclosure: "semi-enclosed", setting: "mixed" }],
    ["drive", "a road for vehicles, private to a house or named in an address", { abbrev: ["Dr"], senseId: "road", senseLabel: "road" }],
    ["path", "a narrow way made by walking, across fields, woods, or gardens"],
    ["trail", "a path through wild country, marked for walkers, riders, or herds"],
    ["track", "a rough path or a prepared course, worn by feet, wheels, or hooves", { senseId: "path", senseLabel: "path" }],
    ["route", "a chosen way from one place to another, by road, rail, sea, or air", { senseId: "chosen-way", senseLabel: "chosen way" }],
    ["way", "a road, path, or direction of travel, as in the way home or lose your way", { senseId: "road-or-direction", senseLabel: "road or direction" }],
    ["bridge", "a structure carrying a road or path over a river, gorge, or another road", { enclosure: "threshold" }],
    ["tunnel", "an underground passage for a road, railway, or walkers through rock or under water", { enclosure: "enclosed", setting: "underground" }],
    ["crossing", "a place where a road, railway, or river is crossed, marked or remembered", { enclosure: "threshold", senseId: "crossing-place", senseLabel: "crossing place" }],
    ["intersection", "the place where roads cross one another, with signals or signs to govern it", { enclosure: "threshold", register: "technical" }],
    ["corner", "the place where two streets or walls meet, a point for turning and meeting", { scale: "intimate", enclosure: "threshold", senseId: "street-corner", senseLabel: "street corner" }],
    ["sidewalk", "the paved path for walkers beside a street, raised above the roadway"],
    ["pavement", "the paved path for walkers beside a street under its British name, and road surfacing elsewhere"],
    ["staircase", "a flight of steps with its railings, joining one floor to another", { setting: "mixed", enclosure: "linear" }],
    ["stair", "one step of a staircase, and in the plural the whole flight between floors", { scale: "intimate", setting: "mixed" }],
    ["ladder", "a frame with rungs for climbing between levels, portable or fixed", { scale: "intimate", enclosure: "threshold", setting: "mixed" }],
    ["ramp", "a sloping surface joining two levels for wheels, feet, or loading", { enclosure: "threshold", setting: "mixed" }],
    ["highway", "a main road between towns, built for fast and heavy traffic", { abbrev: ["Hwy"], scale: "regional" }],
    ["freeway", "a wide highway with controlled entry and no crossings at grade", { scale: "regional" }],
    ["parkway", "a wide landscaped highway or a strip of parkland along a road", { abbrev: ["Pkwy"], scale: "local" }],
    ["railway", "the tracks, stations, and land of a train system, and the system itself", { scale: "regional" }],
    ["railroad", "the tracks and land of a train system under its North American name", { scale: "regional" }],
    ["platform", "a raised flat area beside railway tracks where passengers wait and board", { enclosure: "semi-enclosed", setting: "mixed", senseId: "station-platform", senseLabel: "station platform" }],
    ["dock", "a structure where ships load and unload, or the water space beside it", { setting: "waterside", senseId: "ship-structure", senseLabel: "ship structure" }],
    ["pier", "a structure built out over water for boats to moor beside or walkers to stroll on", { setting: "waterside" }],
    ["wharf", "a platform built along a shore where ships load and unload cargo", { setting: "waterside" }],
    ["passage", "a narrow way through or between places, a corridor, alley, or sea channel", { enclosure: "semi-enclosed", setting: "mixed", senseId: "narrow-way", senseLabel: "narrow way" }],
    ["main street", "the principal street of a town, where shops and public life gather", { head: "street" }],
    ["high street", "the principal shopping street of a town under its British name", { head: "street" }],
    ["dead end", "a street or path closed at one end, where travel turns back on itself", { enclosure: "threshold", head: "end" }],
    ["cul-de-sac", "a street closed at one end with a turning circle, in formal address dress", { enclosure: "threshold", register: "formal" }],
    ["crossroads", "the place where roads cross, and a point of decision in figurative dress", { enclosure: "threshold", plural: false }],
    ["mile", "a unit of distance of 1,760 yards, the measure of roads and journeys", { scale: "landscape", register: "technical", senseId: "distance-unit", senseLabel: "distance unit" }],
    ["kilometer", "a unit of distance of a thousand meters, the measure of roads in most of the world", { variants: ["kilometre"], scale: "landscape", register: "technical" }],
    ["meter", "a unit of length, the base measure from which road distances are built", { variants: ["metre"], scale: "local", register: "technical" }],
    ["block", "the stretch of a street between two cross streets, a walkable unit of a city", { scale: "local", senseId: "city-block", senseLabel: "city block" }],
    ["step", "the distance covered by one stride, and one tread of a staircase", { scale: "intimate", setting: "mixed", senseId: "stride-or-tread", senseLabel: "stride or tread" }],
    ["foot", "a unit of length of twelve inches, the measure of rooms, heights, and depths", { plural: "feet", scale: "intimate", setting: "mixed", register: "technical", senseId: "length-unit", senseLabel: "length unit" }],
  ]),
  ...specs("boundary", [
    ["wall", "a vertical structure enclosing or dividing space, of stone, brick, or plaster", { setting: "mixed" }],
    ["fence", "a barrier of posts and rails, wire, or boards marking a boundary", { setting: "outdoor" }],
    ["gate", "a movable barrier in a fence or wall, opening for people, animals, or vehicles", { scale: "intimate" }],
    ["doorway", "the opening a door closes, the frame a person steps through between rooms", { scale: "intimate", setting: "mixed" }],
    ["door", "the movable panel that closes a doorway, and the opening itself in everyday dress", { scale: "intimate", setting: "mixed" }],
    ["front door", "the main entrance door of a house, where guests arrive and parcels land", { scale: "intimate", setting: "mixed", head: "door" }],
    ["threshold", "the sill at the bottom of a doorway, and the point where one place or state gives way to another", { scale: "intimate", setting: "mixed", register: "literary" }],
    ["window", "an opening in a wall fitted with glass, for light, air, and looking out", { scale: "intimate", setting: "mixed" }],
    ["border", "the line dividing one country, region, or property from another", { scale: "regional", senseId: "dividing-line", senseLabel: "dividing line" }],
    ["frontier", "the border country at the edge of settled or governed land", { scale: "regional", senseId: "border-country", senseLabel: "border country" }],
    ["boundary", "a line or limit marking where one area ends and another begins", { scale: "local" }],
    ["perimeter", "the outer boundary of an area, and the length of that boundary in measure", { scale: "local", register: "technical" }],
    ["edge", "the outer limit of a surface or area, where it ends or drops away", { scale: "local", senseId: "outer-limit", senseLabel: "outer limit" }],
    ["horizon", "the line where earth or sea appears to meet the sky, at the limit of sight", { scale: "landscape", setting: "outdoor", senseId: "sky-line", senseLabel: "sky line" }],
    ["skyline", "the outline of buildings or hills against the sky, read from a distance", { scale: "settlement", setting: "outdoor" }],
    ["hedge", "a row of shrubs planted as a boundary, clipped or left to grow wild", { setting: "outdoor" }],
    ["ditch", "a long narrow trench dug for drainage or as a boundary beside a road or field", { enclosure: "linear", setting: "outdoor" }],
    ["moat", "a deep wide ditch around a castle or town, often filled with water", { enclosure: "linear", setting: "waterside" }],
    ["coastline", "the line where land meets the sea, drawn on maps and walked on shores", { scale: "regional", enclosure: "linear", setting: "waterside" }],
    ["entrance", "the opening or way into a place, where arrivals cross from outside to inside", { scale: "local", senseId: "way-in", senseLabel: "way in" }],
    ["exit", "the opening or way out of a place, marked for leaving in calm or in emergency", { scale: "local", senseId: "way-out", senseLabel: "way out" }],
    ["opening", "a gap or hole in a surface or barrier, where light, air, or passage enters", { scale: "local" }],
    ["barrier", "a structure or obstacle that blocks passage, from a fence to a reef", { scale: "local" }],
    ["railing", "a fence of rails and posts along stairs, balconies, or edges", { scale: "local", enclosure: "linear" }],
    ["curb", "the raised edge of a sidewalk where it meets the street", { variants: ["kerb"], scale: "intimate", setting: "outdoor" }],
  ]),
  ...specs("region", [
    ["country", "a nation with its own government and borders, named on maps and passports", { senseId: "nation", senseLabel: "nation" }],
    ["nation", "a people and the territory they govern, bound by shared name and law", { register: "formal" }],
    ["state", "a political division of a country, or a sovereign country in formal dress", { senseId: "political-division", senseLabel: "political division" }],
    ["province", "an administrative division of a country, governed from its own capital", { register: "formal" }],
    ["county", "an administrative division of a state or country, with its own seat and records"],
    ["district", "a division of a city or region marked out for administration or character", { scale: "local" }],
    ["territory", "land under one government or claimed by one animal, group, or power"],
    ["region", "a large area distinguished by geography, climate, or administration"],
    ["zone", "an area marked out for a purpose or condition, from a time zone to a war zone", { register: "technical" }],
    ["continent", "one of the great land masses of the earth, holding many countries", { scale: "planetary" }],
    ["hemisphere", "half of the earth divided by equator or meridian, north, south, east, or west", { scale: "planetary", register: "technical" }],
    ["land", "the solid surface of the earth, set against sea and sky", { scale: "planetary", senseId: "solid-ground", senseLabel: "solid ground" }],
    ["earth", "the planet people live on, and the ground under their feet in another reading", { scale: "planetary", setting: "mixed", senseId: "planet", senseLabel: "planet" }],
    ["world", "the earth and everything on it, the whole stage of human life", { scale: "planetary", setting: "mixed", senseId: "whole-earth", senseLabel: "whole earth" }],
    ["planet", "a large body orbiting a star, earth among them, with its own surface and sky", { scale: "planetary", setting: "celestial" }],
    ["orbit", "the curved path of a body around a planet or star, and the space along it", { scale: "cosmic", enclosure: "linear", setting: "celestial", register: "technical" }],
    ["galaxy", "a vast system of stars, gas, and dust, the Milky Way among billions", { scale: "cosmic", setting: "celestial" }],
    ["universe", "all of space, time, matter, and energy, the widest frame a passage can name", { scale: "cosmic", enclosure: "unbounded", setting: "celestial" }],
    ["void", "empty space with nothing in it, the dark between stars or a hollow in a structure", { scale: "cosmic", enclosure: "unbounded", setting: "celestial", register: "literary" }],
    ["atmosphere", "the layer of gases around a planet, and the mood of a place in another reading", { scale: "planetary", enclosure: "semi-enclosed", setting: "celestial" }],
    ["air", "the invisible gases around the earth, breathed, flown through, and felt as wind", { scale: "planetary", enclosure: "unbounded", setting: "celestial", senseId: "atmosphere-gas", senseLabel: "atmosphere gas" }],
    ["countryside", "rural land outside towns, fields, villages, and lanes under one name"],
    ["wilderness", "wild land far from settlement, where nature governs and paths are few", { register: "literary" }],
    ["kingdom", "a country ruled by a king or queen, and a realm in figurative dress", { register: "literary" }],
    ["empire", "a group of territories ruled from one center, by conquest or inheritance", { register: "formal" }],
    ["realm", "a kingdom or domain, and a sphere of activity in figurative dress", { register: "literary", senseId: "kingdom", senseLabel: "kingdom" }],
    ["domain", "land or space under one control, from an estate to a ruler's territory", { senseId: "controlled-land", senseLabel: "controlled land" }],
    ["locale", "a place or locality, especially as the setting of an event or story", { scale: "local", register: "formal" }],
    ["locality", "a particular place or neighborhood, named in reports and records", { scale: "local", register: "formal" }],
    ["vicinity", "the area around a place, near enough to count as nearby", { scale: "local", register: "formal" }],
    ["surroundings", "the area and things around a place or person, the setting close at hand", { scale: "local", plural: false }],
    ["environment", "the surroundings a living thing or person exists in, natural or built", { scale: "local", setting: "mixed" }],
    ["habitat", "the natural home of a plant or animal, the place its life is fitted to", { scale: "local", register: "technical", senseId: "natural-home", senseLabel: "natural home" }],
    ["rural", "belonging to the countryside rather than a town, in adjective dress", { grammar: "adjective", plural: false }],
    ["urban", "belonging to a city or town, in adjective dress", { grammar: "adjective", plural: false, scale: "settlement" }],
    ["suburban", "belonging to the suburbs of a city, in adjective dress", { grammar: "adjective", plural: false, scale: "local" }],
    ["coastal", "belonging to or near the coast, in adjective dress", { grammar: "adjective", plural: false, setting: "waterside" }],
  ]),
  ...specs("relative", [
    ["place", "a particular position or area, named or unnamed, where something is or happens", { abbrev: ["Pl"], senseId: "position-or-area", senseLabel: "position or area" }],
    ["space", "an area or volume available or occupied, from a parking space to the space between stars", { enclosure: "unbounded", senseId: "area-or-volume", senseLabel: "area or volume" }],
    ["location", "a particular place or position, pinned for finding again", { register: "formal" }],
    ["spot", "a particular small place, chosen or noticed, as in a spot by the river", { scale: "intimate", senseId: "small-place", senseLabel: "small place" }],
    ["site", "the place where something stands, stood, or will be built", { scale: "local", senseId: "standing-place", senseLabel: "standing place" }],
    ["position", "the place where something sits in relation to others, on a map, field, or page", { senseId: "relative-place", senseLabel: "relative place" }],
    ["point", "a particular place or mark in space, as in a point on the map", { scale: "intimate", senseId: "marked-place", senseLabel: "marked place" }],
    ["area", "a stretch of surface or ground, bounded or roughly known", { scale: "local", senseId: "stretch-of-ground", senseLabel: "stretch of ground" }],
    ["center", "the middle point or part of a place, where routes and attention gather", { variants: ["centre"], scale: "local", senseId: "middle", senseLabel: "middle" }],
    ["middle", "the central part of a place or stretch, between its ends or edges", { scale: "local", senseId: "central-part", senseLabel: "central part" }],
    ["side", "one of the surfaces or areas bounding a place, left, right, near, or far", { senseId: "bounding-area", senseLabel: "bounding area" }],
    ["end", "the extremity of a place or stretch, where it stops or turns", { enclosure: "threshold", senseId: "extremity", senseLabel: "extremity" }],
    ["top", "the highest surface or part of a place, as in the top of the hill", { setting: "elevated", senseId: "highest-part", senseLabel: "highest part" }],
    ["bottom", "the lowest surface or part of a place, as in the bottom of the valley", { setting: "underground", senseId: "lowest-part", senseLabel: "lowest part" }],
    ["front", "the forward-facing part of a place, where it meets street, audience, or weather", { enclosure: "threshold", senseId: "forward-part", senseLabel: "forward part" }],
    ["back", "the rear part of a place, away from its front and its public face", { enclosure: "threshold", senseId: "rear-part", senseLabel: "rear part" }],
    ["left", "the side of the body where the heart mostly sits, and the direction toward it", { grammar: "noun", senseId: "left-side", senseLabel: "left side" }],
    ["right", "the side opposite the left, and the direction toward it", { grammar: "noun", senseId: "right-side", senseLabel: "right side" }],
    ["north", "the direction toward the north pole, and the region lying that way", { scale: "regional", senseId: "direction", senseLabel: "direction" }],
    ["south", "the direction toward the south pole, and the region lying that way", { scale: "regional", senseId: "direction", senseLabel: "direction" }],
    ["east", "the direction of sunrise, and the region lying that way", { scale: "regional", senseId: "direction", senseLabel: "direction" }],
    ["west", "the direction of sunset, and the region lying that way", { scale: "regional", senseId: "direction", senseLabel: "direction" }],
    ["northern", "belonging to the north part of a place, in adjective dress", { grammar: "adjective", plural: false }],
    ["southern", "belonging to the south part of a place, in adjective dress", { grammar: "adjective", plural: false }],
    ["eastern", "belonging to the east part of a place, in adjective dress", { grammar: "adjective", plural: false }],
    ["western", "belonging to the west part of a place, in adjective dress", { grammar: "adjective", plural: false }],
    ["central", "belonging to the center of a place, in adjective dress", { grammar: "adjective", plural: false }],
    ["upper", "higher in position within a place, as in the upper floor or upper valley", { grammar: "adjective", plural: false, setting: "elevated" }],
    ["lower", "less high in position within a place, as in the lower floor or lower valley", { grammar: "adjective", plural: false }],
    ["inner", "further inside a place, away from its edges, in adjective dress", { grammar: "adjective", plural: false, enclosure: "enclosed" }],
    ["outer", "further toward the edge of a place, in adjective dress", { grammar: "adjective", plural: false, enclosure: "threshold" }],
    ["here", "in or at this place, the spot the speaker occupies or points to", { grammar: "adverb", plural: false, senseId: "this-place", senseLabel: "this place" }],
    ["there", "in or at that place, away from the speaker or already named", { grammar: "adverb", plural: false, senseId: "that-place", senseLabel: "that place" }],
    ["away", "at a distance from a place, or toward another place, as in far away or run away", { grammar: "adverb", plural: false }],
    ["abroad", "in or to a foreign country, away from one's own land", { grammar: "adverb", plural: false, scale: "regional" }],
    ["upstairs", "on or to an upper floor of a building, above the main rooms", { grammar: "adverb", plural: false, setting: "elevated", enclosure: "enclosed" }],
    ["downstairs", "on or to a lower floor of a building, below the bedrooms in many houses", { grammar: "adverb", plural: false, enclosure: "enclosed" }],
    ["indoors", "inside a building, under a roof and out of the weather", { grammar: "adverb", plural: false, enclosure: "enclosed", setting: "indoor" }],
    ["outdoors", "outside buildings, in the open air and weather", { grammar: "adverb", plural: false, enclosure: "open", setting: "outdoor" }],
    ["indoor", "belonging inside a building, in adjective dress, as in an indoor pool", { grammar: "adjective", plural: false, enclosure: "enclosed", setting: "indoor" }],
    ["outdoor", "belonging outside buildings, in adjective dress, as in an outdoor market", { grammar: "adjective", plural: false, enclosure: "open", setting: "outdoor" }],
    ["inside", "the inner side or part of a place, or within it in adverb dress", { enclosure: "enclosed", senseId: "inner-side", senseLabel: "inner side" }],
    ["outside", "the outer side or part of a place, or beyond its walls in adverb dress", { enclosure: "open", setting: "outdoor", senseId: "outer-side", senseLabel: "outer side" }],
    ["nearby", "near in space, close at hand, as in a nearby village or stand nearby", { grammar: "adverb", plural: false, scale: "local" }],
    ["faraway", "far in space, distant and often romantic in the telling", { grammar: "adjective", plural: false, scale: "regional", register: "literary" }],
    ["overhead", "above one's head, in the sky or on the ceiling", { grammar: "adverb", plural: false, setting: "elevated" }],
    ["underground", "below the surface of the ground, in tunnels, caves, or buried rooms", { grammar: "adverb", plural: false, enclosure: "enclosed", setting: "underground", senseId: "below-surface", senseLabel: "below the surface" }],
    ["overseas", "across the sea, in or to a foreign land reached by water", { grammar: "adverb", plural: false, scale: "regional", setting: "waterside" }],
    ["ashore", "onto or on the shore, from a boat or the sea", { grammar: "adverb", plural: false, setting: "waterside", enclosure: "threshold" }],
    ["aboard", "on or onto a ship, train, or aircraft, inside the vehicle", { grammar: "adverb", plural: false, enclosure: "enclosed", setting: "mixed" }],
    ["offshore", "away from the shore, out at sea or in another jurisdiction", { grammar: "adverb", plural: false, setting: "waterside" }],
    ["onshore", "toward or on the shore, from the sea", { grammar: "adverb", plural: false, setting: "waterside", enclosure: "threshold" }],
    ["inland", "away from the coast toward the interior of a country", { grammar: "adverb", plural: false, scale: "regional" }],
    ["downtown", "in or to the central district of a town or city, where shops and offices gather", { grammar: "adverb", plural: false, scale: "local", setting: "outdoor", senseId: "city-center", senseLabel: "city center" }],
    ["uptown", "in or to a residential district away from a city center", { grammar: "adverb", plural: false, scale: "local", setting: "outdoor" }],
    ["somewhere", "in or to a place not named or not known, as in somewhere by the river", { grammar: "adverb", plural: false, senseId: "unnamed-place", senseLabel: "unnamed place" }],
    ["anywhere", "in or to any place at all, without restriction", { grammar: "adverb", plural: false }],
    ["nowhere", "in or to no place, the absence of a location", { grammar: "adverb", plural: false }],
    ["everywhere", "in or to all places, spread across the whole scene", { grammar: "adverb", plural: false, enclosure: "unbounded" }],
    ["elsewhere", "in or to another place, not the one named", { grammar: "adverb", plural: false }],
    ["beyond", "on the far side of a place or limit, past what is near or known", { grammar: "preposition", plural: false, enclosure: "threshold", senseId: "far-side", senseLabel: "far side" }],
    ["within", "inside the bounds of a place, not past its edges", { grammar: "preposition", plural: false, enclosure: "enclosed", senseId: "inside-bounds", senseLabel: "inside the bounds" }],
    ["above", "higher than a place or surface, over it in space", { grammar: "preposition", plural: false, setting: "elevated", senseId: "higher-than", senseLabel: "higher than" }],
    ["below", "lower than a place or surface, under it in space", { grammar: "preposition", plural: false, senseId: "lower-than", senseLabel: "lower than" }],
    ["beneath", "under a place or surface, in literary dress for below", { grammar: "preposition", plural: false, register: "literary" }],
    ["beside", "at the side of a place or person, near and level with it", { grammar: "preposition", plural: false, scale: "local" }],
    ["between", "in the space separating two places or things, with one on each side", { grammar: "preposition", plural: false }],
    ["among", "in the middle of a group of places, people, or things", { grammar: "preposition", plural: false }],
    ["across", "from one side of a place to the other, over its surface or width", { grammar: "preposition", plural: false, enclosure: "linear" }],
    ["along", "following the length of a road, river, or edge, beside it as one travels", { grammar: "preposition", plural: false, enclosure: "linear" }],
    ["through", "from one side or end of a place to the other, passing inside it", { grammar: "preposition", plural: false, enclosure: "linear" }],
    ["around", "on all sides of a place, or circling it, or nearby in informal dress", { grammar: "preposition", plural: false }],
    ["behind", "at the back of a place or person, on the far side from the front", { grammar: "preposition", plural: false, senseId: "at-the-back", senseLabel: "at the back" }],
    ["ahead", "in front, further along a road or course, as in the village ahead", { grammar: "adverb", plural: false, enclosure: "linear", senseId: "in-front", senseLabel: "in front" }],
    ["open", "open air or open country, as in out in the open under the sky", { enclosure: "open", setting: "outdoor", senseId: "open-air", senseLabel: "open air" }],
    ["dark", "darkness as a place-like surround, as in wait in the dark", { enclosure: "unbounded", setting: "mixed", senseId: "darkness", senseLabel: "darkness" }],
    ["distance", "the space between places, or a far stretch in view, as in hills in the distance", { enclosure: "linear", senseId: "space-between", senseLabel: "space between" }],
    ["background", "the part of a scene behind the main subject, where distance gathers", { enclosure: "threshold", senseId: "scene-rear", senseLabel: "scene rear" }],
    ["foreground", "the part of a scene nearest the viewer, in front of the main subject", { enclosure: "threshold", senseId: "scene-front", senseLabel: "scene front" }],
    ["ground floor", "the floor of a building at ground level, where the entrance usually opens", { scale: "building", enclosure: "enclosed", setting: "indoor", head: "floor" }],
    ["top floor", "the highest floor of a building, under the roof", { scale: "building", enclosure: "enclosed", setting: "elevated", head: "floor" }],
    ["city center", "the central district of a city, where shops, offices, and transport gather", { variants: ["city centre"], scale: "local", setting: "outdoor", head: "center" }],
    ["river bank", "the sloping land at the edge of a river, where water meets ground", { kind: "waterscape", scale: "local", enclosure: "threshold", setting: "waterside", head: "bank" }],
    ["lake house", "a house beside a lake, built for summers, boats, and looking at water", { kind: "dwelling", scale: "building", enclosure: "enclosed", setting: "waterside", head: "house" }],
    ["beach house", "a house beside a beach, built for sand, salt air, and holidays", { kind: "dwelling", scale: "building", enclosure: "enclosed", setting: "waterside", head: "house" }],
    ["tree house", "a small shelter built in the branches of a tree, reached by ladder or rope", { kind: "dwelling", scale: "intimate", enclosure: "semi-enclosed", setting: "elevated", head: "house" }],
    ["city hall", "the building where a city government meets and keeps its offices", { kind: "building", scale: "building", enclosure: "enclosed", setting: "mixed", head: "hall" }],
    ["town hall", "the building where a town government meets and public gatherings are held", { kind: "building", scale: "building", enclosure: "enclosed", setting: "mixed", head: "hall" }],
    ["post office", "a building where mail is sent, received, and sorted for delivery", { kind: "building", scale: "building", enclosure: "enclosed", setting: "mixed", head: "office" }],
    ["front porch", "the roofed platform at the front entrance of a house", { kind: "interior", scale: "room", enclosure: "semi-enclosed", setting: "mixed", head: "porch" }],
    ["back porch", "the roofed platform at the rear entrance of a house", { kind: "interior", scale: "room", enclosure: "semi-enclosed", setting: "mixed", head: "porch" }],
    ["front yard", "the ground in front of a house, between door and street", { kind: "landscape", scale: "local", enclosure: "semi-enclosed", setting: "outdoor", head: "yard" }],
    ["side street", "a smaller street branching from a main street, quieter in traffic", { kind: "route", scale: "local", enclosure: "linear", setting: "outdoor", head: "street" }],
    ["country road", "a road through rural land, between fields, woods, and villages", { kind: "route", scale: "landscape", enclosure: "linear", setting: "outdoor", head: "road" }],
    ["dirt road", "an unpaved road of packed earth, dusty in summer and muddy in rain", { kind: "route", scale: "local", enclosure: "linear", setting: "outdoor", head: "road" }],
    ["mountain top", "the highest point of a mountain in spaced dress, rock and snow and sky", { kind: "landscape", scale: "local", enclosure: "open", setting: "elevated", head: "top" }],
    ["river mouth", "the place where a river enters a sea or lake and spreads its water", { kind: "waterscape", scale: "local", enclosure: "threshold", setting: "waterside", head: "mouth" }],
    ["spring water", "water from a natural spring, bottled or drunk at the source", { kind: "waterscape", scale: "intimate", enclosure: "open", setting: "waterside", head: "spring" }],
    ["backyard", "the ground behind a house, fenced for play, gardening, and sitting out", { scale: "local", enclosure: "semi-enclosed", setting: "outdoor" }],
    ["back yard", "the ground behind a house in spaced dress, fenced and private", { scale: "local", enclosure: "semi-enclosed", setting: "outdoor", head: "yard" }],
  ]),
];

const CUSTOM_NOTES: Record<string, string> = {
  bank: "The river edge and the money house share a spelling and little else; the neighbors in the sentence, water or account, carry the reading.",
  park: "The public green and the verb for leaving a vehicle share a spelling; a determiner in front leans toward the green, a car after it leans toward the verb.",
  spring: "The water source, the season, and the coil share a spelling; in this catalog the water source is the place reading and the others stay open beside it.",
  home: "Home names a dwelling and the belonging attached to it, and it also travels as an adverb with no preposition in front, as in go home.",
  house: "House names the building a household lives in, and also a legislature, an audience, and the verb for giving shelter.",
  room: "Room names an enclosed stretch inside a building, and also scope or opportunity in figurative dress, as in room to grow.",
  space: "Space names an available area or volume, the region past the atmosphere, a gap between words, and personal room to be oneself.",
  place: "Place names a position or area, someone's home in informal dress, a seat at a table, and the verb for putting or ranking.",
  capital: "Capital names the city where a government sits, and also money, an uppercase letter, and the chief sense in set phrases.",
  state: "State names a political division, a condition, a government, and the verb for saying something formally.",
  country: "Country names a nation, the rural land outside towns, and a music style of guitars and storytelling.",
  field: "Field names open land, a sports ground, an area of study, a physics influence, and the verb for handling questions.",
  court: "Court names an enclosed outdoor area, a law court, a royal household, a sports ground, and the verb for wooing or inviting.",
  street: "Street names a paved town road, and its abbreviation St. also stands before a saint's name, so case and neighbors carry the reading.",
  drive: "Drive names a road in an address, the verb for traveling by vehicle, inner push, and a computer storage device; Dr. also titles a doctor.",
  fort: "Fort names a fortified stronghold, and its abbreviation Ft. also measures feet after a number.",
  mountain: "Mountain names a great rise of land, and its abbreviation Mt. also stands before a proper name, as in Mt. Rainier.",
  here: "Here anchors a scene to the speaker's spot, and it also opens talk in presentational dress, as in here is the letter.",
  there: "There points at a place away from the speaker, and it also presents existence with no place in view, as in there is a letter.",
  left: "Left names a side and a direction, the past of leave, and a political position; the neighbors carry the reading.",
  right: "Right names a side and a direction, correctness, an entitlement, and exactly in adverb dress, as in right here.",
};

function pluralOf(display: string): string {
  const last = display.split(" ").pop() ?? display;
  const prefix = display.slice(0, display.length - last.length);
  if (/(s|x|z|ch|sh)$/.test(last)) return `${prefix}${last}es`;
  if (/[^aeiou]y$/.test(last)) return `${prefix}${last.slice(0, -1)}ies`;
  if (/(f|fe)$/.test(last) && ["roof", "cliff", "gulf"].includes(last) === false) {
    return `${prefix}${last.replace(/fe?$/, "ves")}`;
  }
  return `${prefix}${last}s`;
}


/** Cues for the primary place reading, where the generic list is too broad. */
const SPATIAL_CUES: Record<string, readonly string[]> = {
  bank: ["river", "water", "shore", "muddy", "grassy", "fishing", "sloping"],
  spring: ["water", "source", "rose", "rising", "bubbling", "drank", "mountain", "hot", "mineral"],
  capital: ["city", "government", "country", "nation", "moved", "seat"],
  park: ["bench", "trees", "grass", "walked", "children", "pond", "gate", "picnic"],
  court: ["courtyard", "walls", "fountain", "paved", "gate", "enclosed"],
  field: ["grass", "wheat", "plowed", "hedge", "fence", "walked", "trip", "flowers", "cows"],
  home: ["house", "door", "family", "returned", "warm", "kitchen", "roof"],
  house: ["door", "roof", "rooms", "garden", "street", "party", "walls", "windows"],
  room: ["door", "walls", "window", "bed", "table", "entered", "quiet", "temperature"],
  space: ["parking", "empty", "room", "between", "open", "available", "storage"],
  place: ["named", "quiet", "beautiful", "meeting", "birthplace", "map"],
  country: ["nation", "border", "capital", "government", "map", "citizens"],
  state: ["capital", "border", "governor", "map", "line", "laws"],
  land: ["sea", "shore", "fields", "acres", "dry", "solid", "reached"],
  earth: ["planet", "orbit", "sun", "moon", "world", "globe"],
  world: ["earth", "planet", "map", "travel", "whole", "countries"],
  bay: ["water", "sea", "shore", "boats", "harbor", "harbour", "curved"],
  port: ["ships", "harbor", "harbour", "docks", "cargo", "sailed"],
  channel: ["water", "river", "sea", "boats", "narrow", "deep"],
  passage: ["narrow", "door", "corridor", "alley", "through", "dark"],
  school: ["classrooms", "yard", "bell", "building", "bus", "gate", "roof"],
  station: ["train", "trains", "platform", "passengers", "bus", "arrived", "tracks"],
  terminal: ["airport", "passengers", "flights", "gate", "buses", "arrivals"],
  platform: ["train", "station", "passengers", "tracks", "waited", "edge"],
  bridge: ["river", "crossed", "road", "stone", "span", "water", "walked"],
  tower: ["stone", "clock", "stairs", "roof", "windows", "climbed"],
  market: ["stalls", "square", "vendors", "vegetables", "crowd", "morning"],
  shop: ["counter", "shelves", "window", "street", "owner", "sign"],
  store: ["shelves", "aisles", "counter", "window", "street", "sign"],
  office: ["desk", "door", "window", "meetings", "paperwork", "chair"],
  studio: ["easel", "windows", "paint", "microphone", "lights", "desk"],
  gallery: ["walls", "paintings", "rooms", "visitors", "stairs", "light"],
  chamber: ["stone", "door", "vaulted", "council", "bed", "echo"],
  cell: ["prison", "bars", "door", "monk", "bare", "locked"],
  ward: ["hospital", "beds", "patients", "nurses", "doctor", "visiting"],
  quarter: ["old", "streets", "district", "town", "river", "shops"],
  square: ["town", "market", "statue", "buildings", "paved", "fountain"],
  yard: ["grass", "fence", "garden", "play", "gate", "tree"],
  garden: ["flowers", "vegetables", "gate", "path", "beds", "wall"],
  wood: ["trees", "path", "shade", "birds", "walked", "clearing"],
  desert: ["sand", "dunes", "dry", "heat", "cactus", "crossed"],
  cave: ["rock", "dark", "entrance", "bats", "underground", "mouth"],
  mine: ["coal", "shaft", "tunnel", "workers", "pit", "copper"],
  summit: ["mountain", "climb", "snow", "reached", "peak", "wind"],
  peak: ["mountain", "snow", "sharp", "climbed", "summit", "rock"],
  edge: ["cliff", "table", "water", "forest", "town", "knife"],
  border: ["country", "crossed", "guards", "river", "line", "town"],
  frontier: ["settled", "towns", "west", "border", "forts", "wild"],
  horizon: ["sea", "sky", "sun", "ships", "line", "distant"],
  entrance: ["door", "gate", "hall", "steps", "sign", "arrived"],
  exit: ["door", "sign", "gate", "emergency", "stairs", "marked"],
  center: ["town", "city", "middle", "map", "room", "stage"],
  side: ["left", "right", "near", "far", "other", "street", "river"],
  end: ["street", "road", "town", "line", "pier", "village"],
  top: ["hill", "mountain", "stairs", "tower", "roof", "page"],
  bottom: ["valley", "sea", "lake", "stairs", "hill", "page"],
  front: ["house", "building", "garden", "door", "street", "row"],
  back: ["house", "garden", "door", "room", "seat", "row"],
  left: ["hand", "side", "turn", "door", "bank", "shoulder"],
  right: ["hand", "side", "turn", "door", "bank", "shoulder"],
  north: ["door", "wind", "shore", "side", "end", "wall", "headed"],
  south: ["door", "wind", "shore", "side", "end", "wall", "headed"],
  east: ["door", "wind", "shore", "side", "end", "wall", "headed"],
  west: ["door", "wind", "shore", "side", "end", "wall", "headed"],
  here: ["stay", "sit", "stand", "wait", "come", "live", "right"],
  there: ["stay", "sit", "stand", "wait", "go", "live", "over", "right"],
  inside: ["house", "room", "walls", "warm", "door", "box"],
  outside: ["house", "door", "garden", "street", "cold", "walls"],
  underground: ["tunnel", "cave", "buried", "stairs", "dark", "mine"],
  downtown: ["shops", "offices", "streets", "hotel", "traffic", "went"],
  beyond: ["river", "hills", "gate", "town", "border", "trees"],
  within: ["walls", "city", "bounds", "room", "garden", "reach"],
  above: ["roof", "trees", "town", "clouds", "door", "sea"],
  below: ["stairs", "surface", "town", "cliff", "window", "deck"],
  behind: ["house", "door", "trees", "gate", "curtain", "wall"],
  ahead: ["road", "village", "gate", "lights", "town", "straight"],
  somewhere: ["river", "town", "near", "beyond", "hills", "quiet"],
  floor: ["wooden", "stone", "cold", "boards", "rug", "sat", "dropped"],
  story: ["building", "house", "third", "second", "upper", "windows"],
  landing: ["stairs", "door", "window", "rail", "floor", "turned"],
  deck: ["wooden", "chairs", "garden", "railing", "steps", "sun"],
  suite: ["hotel", "rooms", "bathroom", "door", "floor", "windows"],
  lift: ["floor", "doors", "building", "button", "shaft", "rode"],
  study: ["desk", "books", "lamp", "quiet", "door", "chair"],
  den: ["sofa", "lamp", "cozy", "chair", "television", "tv"],
  nursery: ["baby", "crib", "children", "plants", "seedlings", "room"],
  ground: ["feet", "fell", "sat", "dug", "hard", "soft", "level"],
  sky: ["clouds", "blue", "stars", "birds", "sun", "moon", "clear"],
  air: ["fresh", "cold", "warm", "breathed", "wind", "smell", "open"],
  open: ["sky", "country", "field", "air", "wide", "out"],
  dark: ["waited", "sat", "stood", "night", "room", "eyes"],
  distance: ["hills", "town", "miles", "far", "saw", "heard"],
  background: ["hills", "trees", "painting", "photo", "scene", "distant"],
  foreground: ["flowers", "rocks", "painting", "photo", "scene", "near"],
  mall: ["stores", "shops", "walkways", "parking", "food", "crowd"],
};

function buildEntry(spec: EntrySpec): PlaceCatalogEntry {
  const defaults = KIND_DEFAULTS[spec.kind];
  const components = spec.display.toLowerCase().split(/[\s-]+/);
  const variants = new Set<string>(spec.variants ?? []);
  if (spec.plural !== false) {
    variants.add(typeof spec.plural === "string"
      ? spec.plural : pluralOf(spec.display));
  }
  for (const variant of [...variants]) {
    if (variant === spec.display) variants.delete(variant);
  }
  const primary: PlaceSense = {
    id: spec.senseId ?? spec.kind,
    label: spec.senseLabel ?? spec.kind,
    gloss: spec.gloss,
    cues: spec.spatialCues ?? SPATIAL_CUES[spec.display] ?? PLACE_CUES,
    spatial: true,
    grammar: spec.grammar ?? "noun",
  };
  const others = [...(OTHER_SENSES[spec.display] ?? [])];
  if (NAMEABLE.has(spec.display)) others.push(NAME_SENSE);
  const senses = [primary, ...others];
  const scale = spec.scale ?? defaults.scale;
  const enclosure = spec.enclosure ?? defaults.enclosure;
  const setting = spec.setting ?? defaults.setting;
  const register = spec.register ?? "neutral";
  const note = spec.note ?? CUSTOM_NOTES[spec.display] ??
    `In passage texture, ${spec.display} sits at ${scale} scale with ` +
    `${enclosure} enclosure in a ${setting} setting; its register ` +
    `note is ${register}, and the ${spec.kind} kind is the room ` +
    `this catalog keeps it in.`;
  return {
    id: slug(spec.display),
    display: spec.display,
    variants: [...variants],
    abbreviations: spec.abbrev ?? [],
    kind: spec.kind,
    scale,
    enclosure,
    setting,
    register,
    grammar: spec.grammar ?? "noun",
    components,
    headForm: spec.head !== undefined
      ? spec.head
      : components.length > 1
        ? components[components.length - 1]
        : null,
    gloss: spec.gloss,
    senses,
    note,
    ...(senses.length > 1
      ? {
          ambiguityNote:
            `One spelling, several readings: ${senses
              .map((s) => s.label).join(", ")}. Nearby words and ` +
            `the shape of the construction are counted as a lean, ` +
            `never a ruling.`,
        }
      : {}),
  };
}

export const PLACE_WORD_CATALOG: readonly PlaceCatalogEntry[] =
  CATALOG_SPECS.map(buildEntry);

// ---------------------------------------------------------------------------
// Catalog access
// ---------------------------------------------------------------------------

/** Lowercase, unify apostrophes and hyphens: "Cul-de-Sac" -> "cul de sac". */
export function normalizePlaceWordForm(raw: string): string {
  return raw.trim().toLowerCase().replace(/[’]/g, "'")
    .replace(/[-_]+/g, " ").replace(/\s+/g, " ")
    .replace(/\.+$/g, "");
}

const CATALOG_BY_KEY = new Map<string, PlaceCatalogEntry>();
for (const item of PLACE_WORD_CATALOG) {
  for (const form of [item.display, ...item.variants,
    ...item.abbreviations]) {
    const key = normalizePlaceWordForm(form);
    if (!CATALOG_BY_KEY.has(key)) CATALOG_BY_KEY.set(key, item);
  }
}

/**
 * Catalog entry for a single catalogued spelling, or null.
 * Modifier phrases ("old cottage"), address shapes, and
 * candidate compounds are read by findPlaceWordForms /
 * parsePlaceWordSurface, not by this lookup. A possessive
 * spelling ("city's", "houses'") resolves to its entry.
 */
export function placeWordCatalogEntry(
  form: string,
): PlaceCatalogEntry | null {
  let key = normalizePlaceWordForm(form);
  if (!key) return null;
  const direct = CATALOG_BY_KEY.get(key);
  if (direct) return direct;
  key = key.replace(/'s$/g, "").replace(/'$/g, "");
  return CATALOG_BY_KEY.get(key) ?? null;
}

export function placeWordsByKind(
  kind: PlaceWordKind,
): PlaceCatalogEntry[] {
  return PLACE_WORD_CATALOG.filter((item) => item.kind === kind);
}

export function placeWordsByScale(scale: PlaceScale): PlaceCatalogEntry[] {
  return PLACE_WORD_CATALOG.filter((item) => item.scale === scale);
}

export function placeWordsByEnclosure(
  enclosure: PlaceEnclosure,
): PlaceCatalogEntry[] {
  return PLACE_WORD_CATALOG.filter((item) => item.enclosure === enclosure);
}

export function placeWordsBySetting(
  setting: PlaceSetting,
): PlaceCatalogEntry[] {
  return PLACE_WORD_CATALOG.filter((item) => item.setting === setting);
}

export function placeWordsByRegister(
  register: PlaceRegister,
): PlaceCatalogEntry[] {
  return PLACE_WORD_CATALOG.filter((item) => item.register === register);
}

/** Entries carrying more than one reading candidate. */
export function ambiguousPlaceWords(): PlaceCatalogEntry[] {
  return PLACE_WORD_CATALOG.filter((item) => item.senses.length > 1);
}

/** Phrase entries built on one head word ("room", "street", "floor"). */
export function placePhrasesWith(head: string): PlaceCatalogEntry[] {
  const piece = normalizePlaceWordForm(head);
  return PLACE_WORD_CATALOG.filter(
    (item) => item.components.length > 1 && item.headForm === piece,
  );
}

/** Entries at or above a scale neighborhood, smallest first. */
export function placeWordsAtLeastScale(
  scale: PlaceScale,
): PlaceCatalogEntry[] {
  const floor = PLACE_SCALE_RANK[scale];
  if (floor < 0) return [];
  return PLACE_WORD_CATALOG
    .filter((item) => PLACE_SCALE_RANK[item.scale] >= floor)
    .sort((a, b) =>
      PLACE_SCALE_RANK[a.scale] - PLACE_SCALE_RANK[b.scale] ||
      a.display.localeCompare(b.display));
}

// ---------------------------------------------------------------------------
// Surface classification
// ---------------------------------------------------------------------------

/** Adjectives and qualifiers that attach in front of a place head. */
export const PLACE_WORD_MODIFIERS: readonly string[] = [
  "old", "new", "little", "small", "big", "large", "vast", "tiny",
  "empty", "quiet", "dark", "bright", "narrow", "wide", "broad",
  "high", "low", "upper", "lower", "north", "south", "east",
  "west", "northern", "southern", "eastern", "western", "central",
  "inner", "outer", "front", "back", "rear", "main", "side",
  "top", "bottom", "ground", "stone", "wooden", "brick", "glass",
  "iron", "hidden", "secret", "open", "closed", "public",
  "private", "local", "distant", "remote", "nearby", "faraway",
  "ancient", "modern", "busy", "crowded", "lonely", "wild",
  "deep", "shallow", "steep", "flat", "round", "long", "short",
  "grand", "humble", "sacred", "abandoned", "ruined", "frozen",
  "sandy", "rocky", "wooded", "grassy", "muddy", "dusty", "snowy",
];

const MODIFIER_SET: ReadonlySet<string> = new Set(PLACE_WORD_MODIFIERS);

/** Derived spellings read back to the place word they grow from. */
export const PLACE_DERIVED_FORMS: Readonly<Record<string, string>> = {
  spacious: "space",
  spaciously: "space",
  roomy: "room",
  homeless: "home",
  homely: "home",
  housed: "house",
  unhoused: "house",
  placeless: "place",
  landlocked: "land",
  earthly: "earth",
  worldly: "world",
  nearer: "nearby",
  nearest: "nearby",
  farther: "faraway",
  farthest: "faraway",
  further: "faraway",
  furthest: "faraway",
  higher: "above",
  highest: "above",
  deeper: "below",
  deepest: "below",
};

/** Heads that take a number as a numbered place (Room 204). */
const NUMBERED_HEADS: ReadonlySet<string> = new Set([
  "room", "platform", "gate", "exit", "floor", "apartment",
  "suite", "table", "ward", "cell", "dock", "pier", "terminal",
  "building", "house", "cabin", "tent", "site", "spot", "bay",
]);

/** Units a distance phrase can count in. */
const DISTANCE_UNITS: ReadonlySet<string> = new Set([
  "mile", "miles", "kilometer", "kilometers", "kilometre",
  "kilometres", "meter", "meters", "metre", "metres", "block",
  "blocks", "floor", "floors", "story", "stories", "storey",
  "storeys", "step", "steps", "yard", "yards", "foot", "feet",
  "minute", "minutes", "hour", "hours",
]);

const DISTANCE_UNIT_DISPLAY: Readonly<Record<string, string>> = {
  miles: "mile", kilometers: "kilometer", kilometres: "kilometer",
  kilometre: "kilometer", meters: "meter", metres: "meter",
  metre: "meter", blocks: "block", floors: "floor",
  stories: "story", storeys: "story", storey: "story",
  steps: "step", yards: "yard", feet: "foot",
  minutes: "minute", hours: "hour",
};

/** Generic heads that introduce a proper name (Mount Rainier). */
const GENERIC_PROPER_HEADS: ReadonlySet<string> = new Set([
  "mount", "lake", "river", "fort", "port", "cape", "bay",
  "mountain", "island", "valley", "harbor", "harbour", "city",
  "town", "village",
]);

/** Route heads that close an address or a proper street name. */
const ROUTE_HEADS: ReadonlySet<string> = new Set([
  "street", "avenue", "boulevard", "road", "lane", "drive",
  "court", "place", "square", "parkway", "highway", "alley",
  "st", "ave", "blvd", "rd", "ln", "dr", "ct", "pl", "sq",
  "pkwy", "hwy",
]);

const QUANTITY_WORDS: Readonly<Record<string, number>> = {
  a: 1, an: 1, one: 1, two: 2, three: 3, four: 4, five: 5,
  six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11,
  twelve: 12, thirteen: 13, fourteen: 14, fifteen: 15,
  sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19,
  twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60,
  seventy: 70, eighty: 80, ninety: 90, hundred: 100,
  thousand: 1000, half: 0.5, quarter: 0.25,
};

const DIRECTION_WORDS: ReadonlySet<string> = new Set([
  "north", "south", "east", "west", "northeast", "northwest",
  "southeast", "southwest", "up", "down", "away", "inland",
  "upstairs", "downstairs", "above", "below",
]);

export interface PlaceWordSurface {
  surface: string;
  normalized: string;
  formStyle: PlaceFormStyle;
  /** Letter pieces in the surface ("cul-de-sac" -> 3). */
  pieceCount: number;
  isHyphenated: boolean;
  /** Leading modifier-phrase qualifiers, when present. */
  modifiers: string[];
  /** Possessor in a possessive phrase ("mother's house"), else null. */
  possessor: string | null;
  /** Abbreviation in use ("St"), else null. */
  abbreviation: string | null;
  /** Spelling variant in use ("theatre", "harbour"), else null. */
  spellingVariant: string | null;
  isPlural: boolean;
  isPossessive: boolean;
}

function isQuantityWord(word: string): boolean {
  return word in QUANTITY_WORDS || /^\d+(?:\.\d+)?$/.test(word) ||
    word in DISTANCE_UNITS;
}

function looksLikeDistance(words: string[]): boolean {
  if (words.length < 2) return false;
  if (DISTANCE_UNITS.has(words[0]) &&
    (words[1] === "away" || DIRECTION_WORDS.has(words[1]))) return true;
  let i = 0;
  if (words[0] === "at" && (words[1] === "least" || words[1] === "most")) i = 2;
  else if (words[0] === "no" && words[1] === "more" && words[2] === "than") i = 3;
  else if (words[0] === "about" || words[0] === "around" ||
    words[0] === "nearly" || words[0] === "almost" ||
    words[0] === "over" || words[0] === "under") i = 1;
  if (!isQuantityWord(words[i] ?? "")) return false;
  // Quantity may run two words: "twenty one miles", "half a mile".
  let j = i + 1;
  if (words[j] === "a" || words[j] === "an") j += 1;
  else if (words[j] !== undefined && words[j] in QUANTITY_WORDS &&
    !(words[j] in DISTANCE_UNITS)) j += 1;
  if (!DISTANCE_UNITS.has(words[j] ?? "")) return false;
  const rest = words.slice(j + 1);
  return rest.every((w) => DIRECTION_WORDS.has(w) || w === "from" ||
    w === "here" || w === "there" || w === "of" || w === "walk" ||
    w === "drive");
}

/** Classify how a place surface is dressed, without valuing it. */
export function classifyPlaceWordSurface(
  surface: string,
): PlaceWordSurface {
  const trimmed = surface.trim();
  const normalized = normalizePlaceWordForm(trimmed);
  const rawWords = trimmed.split(/\s+/).filter(Boolean);
  const words = normalized.split(" ").filter(Boolean);
  const pieces = trimmed.toLowerCase()
    .split(/[\s-]+/).filter(Boolean)
    .map((p) => p.replace(/\.+$/g, ""));
  const entry = placeWordCatalogEntry(trimmed);
  const isHyphenated = /[a-z]-[a-z]/i.test(trimmed);
  const isPossessive = /['’]s?$/.test(trimmed) &&
    !/^(its|this|yes)$/i.test(trimmed);
  const abbreviation = entry !== null && words.length === 1 &&
    entry.abbreviations.some(
      (a) => a.toLowerCase() === words[0])
    ? entry.abbreviations.find(
        (a) => a.toLowerCase() === words[0]) ?? null
    : null;
  const spellingVariant = entry !== null && words.length === 1 &&
    entry.variants.includes(words[0]) &&
    words[0] !== pluralOf(entry.display) &&
    !(entry.display === "foot" && words[0] === "feet")
    ? words[0]
    : null;
  const isPlural = entry !== null && words.length === 1 &&
    (words[0] === pluralOf(entry.display) ||
      (entry.display === "foot" && words[0] === "feet")) &&
    words[0] !== entry.display;

  const modifiers: string[] = [];
  let possessor: string | null = null;
  let formStyle: PlaceFormStyle;

  const lastWord = words[words.length - 1] ?? "";
  const firstWord = words[0] ?? "";
  const capitalizedWords = rawWords.map((w) => /^[A-Z]/.test(w));

  if (words.length >= 3 && /^\d/.test(firstWord) &&
    ROUTE_HEADS.has(lastWord)) {
    formStyle = "address";
  } else if (words.length === 2 && NUMBERED_HEADS.has(firstWord) &&
    /^\d/.test(lastWord)) {
    formStyle = "numbered-place";
  } else if (looksLikeDistance(words)) {
    formStyle = "distance-phrase";
  } else if (abbreviation !== null) {
    formStyle = "abbreviation";
  } else if (words.length === 1 && words[0] in PLACE_DERIVED_FORMS) {
    formStyle = "derived";
  } else if (words.length >= 2 && /['’]s$/.test(rawWords[0] ?? "") &&
    placeWordCatalogEntry(words.slice(1).join(" ")) !== null) {
    possessor = firstWord.replace(/'s$/g, "");
    formStyle = "possessive-phrase";
  } else if (entry !== null && words.length > 1 && !isHyphenated) {
    formStyle = "spaced-phrase";
  } else if (entry !== null && isHyphenated) {
    formStyle = "hyphenated-compound";
  } else if (words.length >= 2 &&
    GENERIC_PROPER_HEADS.has(firstWord) &&
    capitalizedWords.slice(1).some(Boolean)) {
    formStyle = "proper-phrase";
  } else if (words.length >= 2 && ROUTE_HEADS.has(lastWord) &&
    capitalizedWords[0] && entry === null) {
    formStyle = "proper-phrase";
  } else if (words.length >= 2 && (() => {
    let i = 0;
    while (i < words.length - 1 &&
      (MODIFIER_SET.has(words[i]) ||
        /^[a-z]+-(lined|facing|story|storey|floor|room|walled|roofed)$/
          .test(rawWords[i]?.toLowerCase() ?? ""))) {
      modifiers.push(words[i]);
      i += 1;
    }
    return modifiers.length > 0 &&
      placeWordCatalogEntry(words.slice(i).join(" ")) !== null;
  })()) {
    formStyle = "modifier-phrase";
  } else if (isHyphenated && pieces.length >= 2 &&
    placeWordCatalogEntry(pieces[pieces.length - 1]) !== null &&
    entry === null) {
    formStyle = "candidate-compound";
  } else if (isPossessive && entry !== null) {
    formStyle = "possessive";
  } else if (isPlural) {
    formStyle = "plural";
  } else if (entry === null && rawWords.length >= 1 &&
    capitalizedWords.every(Boolean) &&
    /^[A-Z]/.test(trimmed) && words.length <= 3 &&
    !/^(the|a|an|it|he|she|they|we|you|this|that)$/.test(firstWord)) {
    formStyle = "proper-name-candidate";
  } else {
    formStyle = "plain-word";
    modifiers.length = 0;
  }
  if (formStyle !== "modifier-phrase") modifiers.length = 0;
  return {
    surface: trimmed,
    normalized,
    formStyle,
    pieceCount: pieces.length,
    isHyphenated,
    modifiers,
    possessor,
    abbreviation,
    spellingVariant,
    isPlural,
    isPossessive: formStyle === "possessive" ||
      formStyle === "possessive-phrase",
  };
}

// ---------------------------------------------------------------------------
// Caller lexicon: the writer's own place words win
// ---------------------------------------------------------------------------

export interface PlaceLexiconEntry {
  /** Surface form as the writer writes it, e.g. "moon hollow". */
  form: string;
  kind: PlaceWordKind;
  scale: PlaceScale;
  enclosure: PlaceEnclosure;
  setting: PlaceSetting;
  register: PlaceRegister;
  /** The writer's own note about the form. */
  note?: string;
}

const LEXICON_KINDS = new Set<string>(PLACE_WORD_KINDS);
const LEXICON_SCALES = new Set<string>(PLACE_SCALES);
const LEXICON_ENCLOSURES = new Set<string>(PLACE_ENCLOSURES);
const LEXICON_SETTINGS = new Set<string>(PLACE_SETTINGS);
const LEXICON_REGISTERS = new Set<string>(PLACE_REGISTERS);

/**
 * Validate untrusted caller-lexicon data (saved JSON, imports).
 * Malformed rows are dropped, never repaired into guesses;
 * duplicate forms keep the first row, as the writer listed them.
 */
export function sanitizePlaceLexicon(
  raw: unknown,
): PlaceLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: PlaceLexiconEntry[] = [];
  for (const row of raw) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as Record<string, unknown>;
    const form = typeof r.form === "string" ? r.form.trim() : "";
    if (!form || form.length > 60) continue;
    const key = normalizePlaceWordForm(form);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      form,
      kind: LEXICON_KINDS.has(r.kind as string)
        ? (r.kind as PlaceWordKind) : "region",
      scale: LEXICON_SCALES.has(r.scale as string)
        ? (r.scale as PlaceScale) : "unspecified",
      enclosure: LEXICON_ENCLOSURES.has(r.enclosure as string)
        ? (r.enclosure as PlaceEnclosure) : "unspecified",
      setting: LEXICON_SETTINGS.has(r.setting as string)
        ? (r.setting as PlaceSetting) : "unspecified",
      register: LEXICON_REGISTERS.has(r.register as string)
        ? (r.register as PlaceRegister) : "neutral",
      ...(typeof r.note === "string" && r.note.trim()
        ? { note: r.note.trim().slice(0, 240) } : {}),
    });
    if (out.length >= 500) break;
  }
  return out;
}

export interface PlaceWordOptions {
  /** The writer's own place words; they win over the catalog. */
  lexicon?: readonly PlaceLexiconEntry[];
  /**
   * Caller knowledge resolving an ambiguous spelling in this
   * text: normalized form -> sense id or sense label. A lean
   * the caller asserts, recorded as theirs.
   */
  knownSenses?: Readonly<Record<string, string>>;
  /**
   * Include candidate forms (ember-hollow, in Riverton,
   * 12 Oak Street). Default true.
   */
  includeCandidates?: boolean;
  /**
   * Include ambiguous candidates whose place reading is one of
   * several ("park the car", "a bank account"). Default true,
   * counted apart; false leaves only settled forms and
   * ambiguous forms whose lean is a place reading ("the park").
   */
  includeAmbiguousCandidates?: boolean;
}

// ---------------------------------------------------------------------------
// Tokenizing a passage
// ---------------------------------------------------------------------------

export interface PlaceWordToken {
  text: string;
  normalized: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
  sentenceInitial: boolean;
  capitalized: boolean;
  isAllCaps: boolean;
  isDigitForm: boolean;
  /** Lowercase hyphen pieces ("cul-de-sac" -> ["cul", "de", "sac"]). */
  pieces: string[];
}

const ABBREV_PATTERN =
  "(?:St|Ave|Blvd|Rd|Ln|Dr|Ct|Sq|Pl|Mt|Ft|Apt|Hwy|Pkwy|Bldg)\\.";

/**
 * Word and digit tokens with offsets. Hyphenated words stay
 * whole (cul-de-sac, north-facing, two-story), because the
 * punctuation is the evidence. Known abbreviations keep their
 * period (St., Ave., Mt.) so the next word is not read as a
 * new sentence. Sentence indexes are a reading aid read off
 * terminal punctuation in the gaps.
 */
export function tokenizePlaceWordText(text: string): PlaceWordToken[] {
  const tokens: PlaceWordToken[] = [];
  const lineStarts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === "\n") lineStarts.push(i + 1);
  }
  const lineOf = (offset: number): number => {
    let lo = 0;
    let hi = lineStarts.length - 1;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (lineStarts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    return lo;
  };
  const pattern = new RegExp(
    `${ABBREV_PATTERN}|\\d+(?:,\\d{3})*(?:\\.\\d+)?` +
    `(?:st|nd|rd|th)?[A-Za-z]?|[A-Za-z]+(?:[-'’][A-Za-z]+)*`,
    "g",
  );
  let match: RegExpExecArray | null;
  let sentenceIndex = 0;
  let previousEnd = 0;
  while ((match = pattern.exec(text)) !== null) {
    const gap = text.slice(previousEnd, match.index);
    const sentenceInitial = tokens.length === 0 ||
      /[.!?]["'’”)\]]*\s/.test(gap) || /\n\s*\n/.test(gap);
    if (tokens.length > 0 && sentenceInitial) sentenceIndex += 1;
    const isDigitForm = /^\d/.test(match[0]);
    const normalized = match[0].toLowerCase()
      .replace(/,/g, "").replace(/\.+$/g, "");
    tokens.push({
      text: match[0],
      normalized,
      start: match.index,
      end: match.index + match[0].length,
      lineIndex: lineOf(match.index),
      sentenceIndex,
      sentenceInitial,
      capitalized: /^[A-Z]/.test(match[0]),
      isAllCaps: /^[A-Z]{2,}$/.test(match[0].replace(/[-.]/g, "")),
      isDigitForm,
      pieces: isDigitForm ? [normalized] : normalized.split("-"),
    });
    previousEnd = match.index + match[0].length;
  }
  return tokens;
}

// ---------------------------------------------------------------------------
// Occurrences in a passage
// ---------------------------------------------------------------------------

export interface PlaceLean {
  /** Sense id the evidence leans toward, or null when open. */
  leaningSenseId: string | null;
  source: "caller-knowledge" | "construction" | "cue-words" | "open";
  /** Cue words counted near the form, per sense id. */
  cueCounts: Readonly<Record<string, number>>;
}

export interface PlaceWordOccurrence {
  surface: string;
  normalized: string;
  display: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
  sentenceInitial: boolean;
  tokenIndexStart: number;
  /** Exclusive token index after the occurrence. */
  tokenIndexEnd: number;
  kind: PlaceWordKind;
  scale: PlaceScale;
  enclosure: PlaceEnclosure;
  setting: PlaceSetting;
  register: PlaceRegister | null;
  grammar: PlaceGrammar;
  components: readonly string[];
  headForm: string | null;
  /** Modifier-phrase qualifiers attached ("old", "stone"), in order. */
  modifiers: readonly string[];
  /** Possessor in a possessive phrase ("mother's house"), else null. */
  possessor: string | null;
  formStyle: PlaceFormStyle;
  role: PlaceRole;
  /** True when the catalog or the caller's lexicon knows the form. */
  known: boolean;
  /** Why an unknown form was flagged; null for known forms. */
  candidateReason: string | null;
  entryId: string | null;
  gloss: string;
  senses: readonly PlaceSense[];
  ambiguous: boolean;
  capitalized: boolean;
  /** Capitalized mid-sentence spelling that also serves as a name. */
  properNameCandidate: boolean;
  isHyphenated: boolean;
  /** Abbreviation in use ("St"), else null. */
  abbreviation: string | null;
  /** Quantity in a distance phrase (three miles -> 3), else null. */
  quantityValue: number | null;
  /** Unit in a distance phrase ("mile", "block"), else null. */
  quantityUnit: string | null;
  /** Direction closing a distance phrase ("north", "away"), else null. */
  direction: string | null;
  /** How firmly a distance quantity is pinned by markers. */
  exactness: "exact-marked" | "approximate-marked" | "lower-bound" |
    "upper-bound" | "unmarked";
  exactnessMarker: string | null;
  /** Number in a numbered place (Room 204 -> "204"), else null. */
  numberedLabel: string | null;
  /** House number in an address shape (12 Oak Street -> 12), else null. */
  addressNumber: number | null;
  /** Proper-name part of a proper or address form, else null. */
  properName: string | null;
  precedingWord: string | null;
  followingWord: string | null;
  /** Ambiguity reading; null when the form has one sense. */
  lean: PlaceLean | null;
}

interface ResolvedPlace {
  display: string;
  entryId: string | null;
  kind: PlaceWordKind;
  scale: PlaceScale;
  enclosure: PlaceEnclosure;
  setting: PlaceSetting;
  register: PlaceRegister | null;
  grammar: PlaceGrammar;
  components: readonly string[];
  headForm: string | null;
  gloss: string;
  senses: readonly PlaceSense[];
}

function resolvedFromEntry(entry: PlaceCatalogEntry): ResolvedPlace {
  return {
    display: entry.display,
    entryId: entry.id,
    kind: entry.kind,
    scale: entry.scale,
    enclosure: entry.enclosure,
    setting: entry.setting,
    register: entry.register,
    grammar: entry.grammar,
    components: entry.components,
    headForm: entry.headForm,
    gloss: entry.gloss,
    senses: entry.senses,
  };
}

function lexiconEntry(item: PlaceLexiconEntry): PlaceCatalogEntry {
  const gloss = item.note ??
    `the writer's own ${item.kind} place word, tagged by the writer`;
  const display = normalizePlaceWordForm(item.form);
  const components = display.split(" ");
  return {
    id: slug(display),
    display,
    variants: [],
    abbreviations: [],
    kind: item.kind,
    scale: item.scale,
    enclosure: item.enclosure,
    setting: item.setting,
    register: item.register,
    grammar: "noun",
    components,
    headForm: components.length > 1
      ? components[components.length - 1] : null,
    gloss,
    senses: [{
      id: item.kind, label: item.kind, gloss, cues: PLACE_CUES,
      spatial: true, grammar: "noun",
    }],
    note: gloss,
  };
}

interface PlaceMatch {
  tokenLength: number;
  resolved: ResolvedPlace;
  formStyle: PlaceFormStyle;
  modifiers: string[];
  possessor: string | null;
  known: boolean;
  candidateReason: string | null;
  /** Sense id the construction itself leans toward, when any. */
  constructionSenseId: string | null;
  abbreviation: string | null;
  quantityValue: number | null;
  quantityUnit: string | null;
  direction: string | null;
  exactness: PlaceWordOccurrence["exactness"];
  exactnessMarker: string | null;
  numberedLabel: string | null;
  addressNumber: number | null;
  properName: string | null;
  /** Head piece of a candidate compound, for the excluded fallback. */
  candidateHead: { piece: string; entry: PlaceCatalogEntry } | null;
}

function baseMatch(
  partial: Partial<PlaceMatch> & Pick<PlaceMatch,
    "tokenLength" | "resolved" | "formStyle">,
): PlaceMatch {
  return {
    modifiers: [],
    possessor: null,
    known: true,
    candidateReason: null,
    constructionSenseId: null,
    abbreviation: null,
    quantityValue: null,
    quantityUnit: null,
    direction: null,
    exactness: "unmarked",
    exactnessMarker: null,
    numberedLabel: null,
    addressNumber: null,
    properName: null,
    candidateHead: null,
    ...partial,
  };
}

const PHRASE_BY_KEY = new Map<string, PlaceCatalogEntry>();
for (const item of PLACE_WORD_CATALOG) {
  if (item.components.length < 2) continue;
  for (const form of [item.display, ...item.variants]) {
    const key = normalizePlaceWordForm(form);
    if (!PHRASE_BY_KEY.has(key)) PHRASE_BY_KEY.set(key, item);
  }
}

const DETERMINERS: ReadonlySet<string> = new Set([
  "the", "a", "an", "this", "that", "these", "those", "my",
  "your", "his", "her", "its", "our", "their", "each", "every",
  "any", "some", "no", "one", "another",
]);

const LOCATIVE_PREPS: ReadonlySet<string> = new Set([
  "in", "at", "on", "near", "inside", "outside", "across",
  "through", "along", "beside", "behind", "beyond", "toward",
  "towards", "from", "into", "onto", "over", "under", "between",
  "among", "around", "past", "within", "by", "off", "upon",
]);

const ROLE_BY_PREP: Readonly<Record<string, PlaceRole>> = {
  in: "location", at: "location", on: "location",
  inside: "location", within: "location", upon: "location",
  to: "destination", into: "destination", onto: "destination",
  toward: "destination", towards: "destination",
  from: "source",
  through: "path", along: "path", across: "path", past: "path",
  over: "path", under: "path", around: "path",
  up: "path", down: "path",
  near: "proximity", beside: "proximity", by: "proximity",
  behind: "proximity", beyond: "proximity", between: "proximity",
  among: "proximity", off: "proximity", outside: "proximity",
};

const MODALS: ReadonlySet<string> = new Set([
  "will", "would", "can", "could", "should", "must", "may",
  "might", "shall", "do", "does", "did", "to",
]);

const SUBJECT_PRONOUNS: ReadonlySet<string> = new Set([
  "i", "you", "he", "she", "we", "they", "it",
]);

const OBJECT_LEADS: ReadonlySet<string> = new Set([
  "the", "a", "an", "this", "that", "it", "them", "him", "her",
  "me", "us", "you",
]);

const PROPER_EXCLUSIONS: ReadonlySet<string> = new Set([
  "i", "the", "a", "an", "it", "he", "she", "they", "we", "you",
  "this", "that", "these", "those", "there", "here", "when",
  "where", "what", "who", "whom", "how", "why", "but", "and",
  "or", "if", "as", "at", "in", "on", "to", "from", "near",
  "monday", "tuesday", "wednesday", "thursday", "friday",
  "saturday", "sunday", "january", "february", "march", "april",
  "may", "june", "july", "august", "september", "october",
  "november", "december", "mr", "mrs", "ms", "miss", "dr", "st",
  "god", "english", "french", "spanish", "german", "italian",
  "christmas", "easter", "halloween", "thanksgiving",
]);

const NAME_FOLLOW_VERBS: ReadonlySet<string> = new Set([
  "said", "arrived", "smiled", "laughed", "asked", "walked",
  "nodded", "waved", "called", "wrote", "stood", "sat", "ran",
  "looked", "turned", "spoke", "whispered", "shouted", "came",
  "went", "left", "entered", "waited", "watched", "listened",
]);

function tokenKey(token: PlaceWordToken): string {
  return token.normalized.replace(/-/g, " ");
}

function adjacent(
  text: string, tokens: PlaceWordToken[], from: number, to: number,
): boolean {
  for (let i = from; i < to; i += 1) {
    const a = tokens[i];
    const b = tokens[i + 1];
    if (!a || !b) return false;
    if (a.sentenceIndex !== b.sentenceIndex) return false;
    const gap = text.slice(a.end, b.start);
    if (!/^\s+$/.test(gap)) return false;
  }
  return true;
}

function sequenceKey(tokens: PlaceWordToken[], from: number, length: number): string {
  return tokens.slice(from, from + length).map(tokenKey).join(" ");
}

function syntheticResolved(
  display: string, kind: PlaceWordKind, scale: PlaceScale,
  enclosure: PlaceEnclosure, setting: PlaceSetting,
  gloss: string, senses: PlaceSense[],
  headForm: string | null = null,
): ResolvedPlace {
  return {
    display,
    entryId: null,
    kind, scale, enclosure, setting,
    register: null,
    grammar: "noun",
    components: display.split(/[\s-]+/),
    headForm,
    gloss,
    senses,
  };
}

function quantityAt(
  tokens: PlaceWordToken[], i: number,
): { value: number; length: number } | null {
  const token = tokens[i];
  if (!token) return null;
  if (token.isDigitForm) {
    const value = Number(token.normalized.replace(/(st|nd|rd|th)$/g, ""));
    return Number.isFinite(value) ? { value, length: 1 } : null;
  }
  // Hyphenated quantity: twenty-one.
  if (token.pieces.length === 2 &&
    token.pieces.every((p) => p in QUANTITY_WORDS)) {
    return {
      value: QUANTITY_WORDS[token.pieces[0]] +
        QUANTITY_WORDS[token.pieces[1]],
      length: 1,
    };
  }
  const word = token.normalized;
  if (!(word in QUANTITY_WORDS)) return null;
  const next = tokens[i + 1]?.normalized;
  if ((word === "half" || word === "quarter") &&
    (next === "a" || next === "an")) {
    return { value: QUANTITY_WORDS[word], length: 2 };
  }
  if (next !== undefined && next in QUANTITY_WORDS &&
    QUANTITY_WORDS[word] >= 20 && QUANTITY_WORDS[next] < 10) {
    return { value: QUANTITY_WORDS[word] + QUANTITY_WORDS[next], length: 2 };
  }
  return { value: QUANTITY_WORDS[word], length: 1 };
}

const BARE_DISTANCE_UNITS: ReadonlySet<string> = new Set([
  "mile", "miles", "kilometer", "kilometers", "kilometre",
  "kilometres", "block", "blocks",
]);

function distanceMatch(
  text: string, tokens: PlaceWordToken[], i: number,
): PlaceMatch | null {
  const word = tokens[i]?.normalized ?? "";
  // Vague distance: miles away, blocks north.
  if (DISTANCE_UNITS.has(word) && tokens[i + 1] &&
    (tokens[i + 1].normalized === "away" ||
      DIRECTION_WORDS.has(tokens[i + 1].normalized)) &&
    adjacent(text, tokens, i, i + 1)) {
    const unit = DISTANCE_UNIT_DISPLAY[word] ?? word;
    const entry = placeWordCatalogEntry(unit);
    const resolved = entry
      ? resolvedFromEntry(entry)
      : syntheticResolved(unit, "route", "local", "linear", "outdoor",
          `a measure of distance or travel, counted in ${unit}s`,
          [sense("distance", "distance",
            `a measure of distance or travel, counted in ${unit}s`,
            ["away", "walk", "drive", "from"], { spatial: true })]);
    return baseMatch({
      tokenLength: 2,
      resolved: { ...resolved, display: sequenceKey(tokens, i, 2) },
      formStyle: "distance-phrase",
      constructionSenseId: resolved.senses[0].id,
      quantityValue: null,
      quantityUnit: unit,
      direction: tokens[i + 1].normalized,
    });
  }
  // Hyphenated quantity-unit: half-mile, three-mile (attributive).
  const token = tokens[i];
  if (token && token.pieces.length === 2 &&
    token.pieces[0] in QUANTITY_WORDS &&
    DISTANCE_UNITS.has(token.pieces[1]) &&
    (BARE_DISTANCE_UNITS.has(token.pieces[1]) ||
      ["away", "north", "south", "east", "west", "up", "down",
        "from"].includes(tokens[i + 1]?.normalized ?? ""))) {
    const unit = DISTANCE_UNIT_DISPLAY[token.pieces[1]] ??
      token.pieces[1];
    const entry = placeWordCatalogEntry(unit);
    if (entry) {
      return baseMatch({
        tokenLength: 1,
        resolved: { ...resolvedFromEntry(entry),
          display: token.normalized },
        formStyle: "distance-phrase",
        constructionSenseId: entry.senses[0].id,
        quantityValue: QUANTITY_WORDS[token.pieces[0]],
        quantityUnit: unit,
      });
    }
  }
  let start = i;
  let exactness: PlaceWordOccurrence["exactness"] = "unmarked";
  let marker: string | null = null;
  if (["about", "around", "nearly", "almost"].includes(word)) {
    exactness = "approximate-marked";
    marker = word;
    start = i + 1;
  } else if (["exactly", "precisely"].includes(word)) {
    exactness = "exact-marked";
    marker = word;
    start = i + 1;
  } else if ((word === "at" &&
      ["least", "most"].includes(tokens[i + 1]?.normalized ?? "")) ||
    (word === "no" && tokens[i + 1]?.normalized === "more" &&
      tokens[i + 2]?.normalized === "than")) {
    const length = word === "at" ? 2 : 3;
    exactness = tokens[i + length - 1].normalized === "least"
      ? "lower-bound" : "upper-bound";
    marker = sequenceKey(tokens, i, length);
    start = i + length;
  } else if (word === "over") {
    exactness = "lower-bound";
    marker = word;
    start = i + 1;
  } else if (word === "under") {
    exactness = "upper-bound";
    marker = word;
    start = i + 1;
  }
  const quantity = quantityAt(tokens, start);
  if (!quantity) return null;
  const unitIndex = start + quantity.length;
  const unitWord = tokens[unitIndex]?.normalized ?? "";
  if (!DISTANCE_UNITS.has(unitWord)) return null;
  if (!adjacent(text, tokens, i, unitIndex)) return null;
  let end = unitIndex + 1;
  let direction: string | null = null;
  const tail = tokens[end]?.normalized;
  if (tail !== undefined &&
    (DIRECTION_WORDS.has(tail) || tail === "back" ||
      tail === "forward") &&
    adjacent(text, tokens, end - 1, end)) {
    direction = tail;
    end += 1;
  } else if (tail === "from" && tokens[end + 1] &&
    ["here", "there"].includes(tokens[end + 1].normalized) &&
    adjacent(text, tokens, end - 1, end + 1)) {
    direction = `from ${tokens[end + 1].normalized}`;
    end += 2;
  }
  if (tokens[end]?.normalized === "or" &&
    tokens[end + 1]?.normalized === "so" &&
    adjacent(text, tokens, end - 1, end + 1)) {
    exactness = "approximate-marked";
    marker = "or so";
    end += 2;
    const after = tokens[end]?.normalized;
    if (direction === null && after !== undefined &&
      (DIRECTION_WORDS.has(after) || after === "back" ||
        after === "forward") &&
      adjacent(text, tokens, end - 1, end)) {
      direction = after;
      end += 1;
    }
  }
  // Units that measure other things need a spatial tail.
  if (!BARE_DISTANCE_UNITS.has(unitWord) && direction === null &&
    exactness === "unmarked") {
    return null;
  }
  if (["minute", "minutes", "hour", "hours"].includes(unitWord) &&
    direction === null) {
    return null;
  }
  const unit = DISTANCE_UNIT_DISPLAY[unitWord] ?? unitWord;
  const entry = placeWordCatalogEntry(unit);
  const resolved = entry
    ? resolvedFromEntry(entry)
    : syntheticResolved(unit, "route", "local", "linear", "outdoor",
        `a measure of distance or travel, counted in ${unit}s`,
        [sense("distance", "distance",
          `a measure of distance or travel, counted in ${unit}s`,
          ["away", "walk", "drive", "from"], { spatial: true })]);
  return baseMatch({
    tokenLength: end - i,
    resolved: { ...resolved, display: sequenceKey(tokens, i, end - i) },
    formStyle: "distance-phrase",
    constructionSenseId: resolved.senses[0].id,
    quantityValue: quantity.value,
    quantityUnit: unit,
    direction,
    exactness,
    exactnessMarker: marker,
  });
}

function addressMatch(
  text: string, tokens: PlaceWordToken[], i: number,
): PlaceMatch | null {
  const first = tokens[i];
  if (!first?.isDigitForm) return null;
  const number = Number(first.normalized.replace(/(st|nd|rd|th)$/g, ""));
  if (!Number.isFinite(number)) return null;
  for (let nameLength = 3; nameLength >= 1; nameLength -= 1) {
    const headIndex = i + 1 + nameLength;
    const head = tokens[headIndex];
    if (!head || !ROUTE_HEADS.has(head.normalized)) continue;
    const nameTokens = tokens.slice(i + 1, headIndex);
    if (!nameTokens.every((t) => t.capitalized &&
      !PROPER_EXCLUSIONS.has(t.normalized))) continue;
    if (!adjacent(text, tokens, i, headIndex)) continue;
    const headEntry = placeWordCatalogEntry(head.normalized);
    const properName = text.slice(
      nameTokens[0].start, nameTokens[nameTokens.length - 1].end);
    const resolved = syntheticResolved(
      sequenceKey(tokens, i, headIndex - i + 1),
      "route", "local", "linear", "outdoor",
      "an address-shaped form: a house number, a proper name, and a route head, read as a shape in the passage",
      [
        sense("address", "address",
          "a dwelling or building pinned by number and street name in the passage",
          ["street", "avenue", "road", "lane", "drive", "lives", "moved"],
          { spatial: true }),
        sense("candidate-identity", "candidate identity",
          "the same shape with its real-world identity unconfirmed; no address book is consulted",
          [], { spatial: true }),
      ],
      headEntry?.display ?? head.normalized,
    );
    return baseMatch({
      tokenLength: headIndex - i + 1,
      resolved,
      formStyle: "address",
      known: false,
      candidateReason:
        "address-shaped form; the shape is read, the real-world " +
        "identity stays a candidate and no address book is consulted",
      constructionSenseId: "address",
      addressNumber: number,
      properName,
      abbreviation: headEntry?.abbreviations.find(
        (a) => a.toLowerCase() === head.normalized) ?? null,
    });
  }
  return null;
}

function numberedMatch(
  text: string, tokens: PlaceWordToken[], i: number,
): PlaceMatch | null {
  const head = tokens[i];
  const number = tokens[i + 1];
  if (!head || !number?.isDigitForm) return null;
  if (!NUMBERED_HEADS.has(head.normalized)) return null;
  if (!adjacent(text, tokens, i, i + 1)) return null;
  const entry = placeWordCatalogEntry(head.normalized);
  if (!entry) return null;
  const resolved = {
    ...resolvedFromEntry(entry),
    display: `${entry.display} ${number.normalized}`,
  };
  return baseMatch({
    tokenLength: 2,
    resolved,
    formStyle: "numbered-place",
    constructionSenseId: entry.senses[0].id,
    numberedLabel: number.text,
  });
}

function properSenses(): PlaceSense[] {
  return [
    sense("proper-place", "proper place",
      "a named place: a town, district, landmark, or region carrying a proper name",
      ["in", "at", "to", "from", "near", "town", "city", "river"],
      { spatial: true, grammar: "name" }),
    sense("person-name", "person name",
      "a person's name in the same capitalized dress, traveling or spoken of",
      ["said", "arrived", "smiled", "wrote", "called", "met"],
      { grammar: "name" }),
    sense("organization", "organization",
      "an organization or institution carrying a proper name, at a place or acting as one",
      ["announced", "said", "reported", "office", "staff", "founded"],
      { grammar: "name" }),
  ];
}

function genericProperMatch(
  text: string, tokens: PlaceWordToken[], i: number,
): PlaceMatch | null {
  const head = tokens[i];
  if (!head || !GENERIC_PROPER_HEADS.has(head.normalized)) return null;
  const next = tokens[i + 1];
  if (!next?.capitalized || PROPER_EXCLUSIONS.has(next.normalized)) {
    return null;
  }
  if (!adjacent(text, tokens, i, i + 1)) return null;
  // A lower-case generic needs a capitalized name after it;
  // a capitalized generic at a sentence start needs the same.
  let length = 2;
  while (length < 4) {
    const extra = tokens[i + length];
    if (!extra?.capitalized ||
      PROPER_EXCLUSIONS.has(extra.normalized)) break;
    if (!adjacent(text, tokens, i + length - 1, i + length)) break;
    length += 1;
  }
  const headEntry = placeWordCatalogEntry(head.normalized);
  const properName = text.slice(tokens[i + 1].start,
    tokens[i + length - 1].end);
  const genericKind: PlaceWordKind =
    ["fort", "port", "city", "town", "village"].includes(head.normalized)
      ? "settlement"
      : ["lake", "river", "bay", "harbor", "harbour"].includes(head.normalized)
        ? "waterscape"
        : headEntry?.kind ?? "landscape";
  const resolved = syntheticResolved(
    sequenceKey(tokens, i, length),
    genericKind,
    headEntry?.scale ?? "landscape",
    headEntry?.enclosure ?? "open",
    headEntry?.setting ?? "outdoor",
    `a generic place head (${head.normalized}) joined to a proper name, read as a named place in the passage`,
    properSenses(),
    headEntry?.display ?? head.normalized,
  );
  return baseMatch({
    tokenLength: length,
    resolved,
    formStyle: "proper-phrase",
    known: false,
    candidateReason:
      "generic head plus proper name; the named place stays a " +
      "candidate and no gazetteer is consulted",
    constructionSenseId: "proper-place",
    properName,
  });
}

function properRouteMatch(
  text: string, tokens: PlaceWordToken[], i: number,
): PlaceMatch | null {
  const first = tokens[i];
  if (!first?.capitalized || first.sentenceInitial) return null;
  if (PROPER_EXCLUSIONS.has(first.normalized)) return null;
  for (let nameLength = 2; nameLength >= 1; nameLength -= 1) {
    const headIndex = i + nameLength;
    const head = tokens[headIndex];
    if (!head || !ROUTE_HEADS.has(head.normalized)) continue;
    if (!head.capitalized &&
      !/^(st|ave|blvd|rd|ln|dr|ct|pl|sq|pkwy|hwy)$/
        .test(head.normalized)) continue;
    const nameTokens = tokens.slice(i, headIndex);
    if (!nameTokens.every((t) => t.capitalized &&
      !PROPER_EXCLUSIONS.has(t.normalized))) continue;
    if (!adjacent(text, tokens, i, headIndex)) continue;
    const headEntry = placeWordCatalogEntry(head.normalized);
    const properName = text.slice(first.start,
      nameTokens[nameTokens.length - 1].end);
    const resolved = syntheticResolved(
      sequenceKey(tokens, i, headIndex - i + 1),
      "route", "local", "linear", "outdoor",
      "a proper name joined to a route head, read as a named street or road in the passage",
      properSenses(),
      headEntry?.display ?? head.normalized,
    );
    return baseMatch({
      tokenLength: headIndex - i + 1,
      resolved,
      formStyle: "proper-phrase",
      known: false,
      candidateReason:
        "proper name plus route head; the named street stays a " +
        "candidate and no gazetteer is consulted",
      constructionSenseId: "proper-place",
      properName,
      abbreviation: headEntry?.abbreviations.find(
        (a) => a.toLowerCase() === head.normalized) ?? null,
    });
  }
  return null;
}

function properCandidateMatch(
  text: string, tokens: PlaceWordToken[], i: number,
): PlaceMatch | null {
  const first = tokens[i];
  if (!first?.capitalized || first.sentenceInitial) return null;
  if (PROPER_EXCLUSIONS.has(first.normalized)) return null;
  if (placeWordCatalogEntry(first.normalized) !== null) return null;
  const previous = tokens[i - 1]?.normalized;
  if (previous === undefined || !LOCATIVE_PREPS.has(previous)) {
    return null;
  }
  let length = 1;
  while (length < 3) {
    const extra = tokens[i + length];
    if (!extra?.capitalized ||
      PROPER_EXCLUSIONS.has(extra.normalized)) break;
    if (!adjacent(text, tokens, i + length - 1, i + length)) break;
    length += 1;
  }
  const properName = text.slice(first.start,
    tokens[i + length - 1].end);
  const resolved = syntheticResolved(
    sequenceKey(tokens, i, length),
    "settlement", "settlement", "open", "outdoor",
    "a capitalized unknown after a locative preposition, read as a proper-place candidate in the passage",
    properSenses(),
  );
  return baseMatch({
    tokenLength: length,
    resolved,
    formStyle: "proper-name-candidate",
    known: false,
    candidateReason:
      "capitalized unknown after a locative preposition; a proper " +
      "place, a person, and an organization all stay open and no " +
      "gazetteer is consulted",
    constructionSenseId: "proper-place",
    properName,
  });
}

function catalogPhraseMatch(
  text: string, tokens: PlaceWordToken[], i: number,
): PlaceMatch | null {
  for (let length = 4; length >= 2; length -= 1) {
    if (i + length > tokens.length) continue;
    if (!adjacent(text, tokens, i, i + length - 1)) continue;
    const entry = PHRASE_BY_KEY.get(sequenceKey(tokens, i, length));
    if (entry) {
      return baseMatch({
        tokenLength: length,
        resolved: resolvedFromEntry(entry),
        formStyle: "spaced-phrase",
      });
    }
  }
  return null;
}

const HEAD_KINDS: ReadonlySet<PlaceWordKind> = new Set([
  "interior", "dwelling", "building", "settlement", "landscape",
  "waterscape", "route", "boundary", "region",
]);

function headEntryAt(
  text: string, tokens: PlaceWordToken[], i: number,
): { entry: PlaceCatalogEntry; length: number } | null {
  const phrase = catalogPhraseMatch(text, tokens, i);
  if (phrase && phrase.resolved.entryId) {
    const entry = PLACE_WORD_CATALOG.find(
      (item) => item.id === phrase.resolved.entryId);
    if (entry && HEAD_KINDS.has(entry.kind)) {
      return { entry, length: phrase.tokenLength };
    }
  }
  const token = tokens[i];
  if (!token) return null;
  const entry = placeWordCatalogEntry(tokenKey(token));
  if (entry && HEAD_KINDS.has(entry.kind) && entry.grammar === "noun") {
    return { entry, length: 1 };
  }
  return null;
}

function possessivePhraseMatch(
  text: string, tokens: PlaceWordToken[], i: number,
): PlaceMatch | null {
  const token = tokens[i];
  if (!token || !/['’]s$/.test(token.text)) return null;
  const possessor = token.normalized.replace(/'s$/g, "");
  if (["it", "he", "she", "they", "we", "you"].includes(possessor)) {
    return null;
  }
  if (!adjacent(text, tokens, i, i + 1)) return null;
  const head = headEntryAt(text, tokens, i + 1);
  if (!head) return null;
  return baseMatch({
    tokenLength: 1 + head.length,
    resolved: resolvedFromEntry(head.entry),
    formStyle: "possessive-phrase",
    possessor,
  });
}

const HYPHEN_MODIFIER_TAILS: ReadonlySet<string> = new Set([
  "lined", "facing", "walled", "roofed", "lit", "story",
  "storey", "floor", "room", "level", "sided", "topped",
]);

function isModifierToken(token: PlaceWordToken): boolean {
  if (MODIFIER_SET.has(token.normalized)) return true;
  if (token.pieces.length >= 2 &&
    HYPHEN_MODIFIER_TAILS.has(token.pieces[token.pieces.length - 1])) {
    return true;
  }
  return false;
}

function modifierPhraseMatch(
  text: string, tokens: PlaceWordToken[], i: number,
): PlaceMatch | null {
  const modifiers: string[] = [];
  let j = i;
  while (j < tokens.length && modifiers.length < 3 &&
    isModifierToken(tokens[j])) {
    if (j > i && !adjacent(text, tokens, j - 1, j)) break;
    modifiers.push(tokens[j].normalized);
    j += 1;
  }
  if (modifiers.length === 0 || j >= tokens.length) return null;
  if (!adjacent(text, tokens, j - 1, j)) return null;
  const head = headEntryAt(text, tokens, j);
  if (!head) return null;
  // A modifier that is itself the head of a catalog phrase was
  // already tried as a phrase; here it qualifies the head.
  return baseMatch({
    tokenLength: j - i + head.length,
    resolved: resolvedFromEntry(head.entry),
    formStyle: "modifier-phrase",
    modifiers,
  });
}

function singleMatch(
  tokens: PlaceWordToken[], i: number,
): PlaceMatch | null {
  const token = tokens[i];
  if (!token || token.isDigitForm) return null;
  const key = tokenKey(token);
  // Derived forms first: spacious, roomy, homeless.
  const derivedBase = PLACE_DERIVED_FORMS[token.normalized];
  if (derivedBase) {
    const entry = placeWordCatalogEntry(derivedBase);
    if (entry) {
      return baseMatch({
        tokenLength: 1,
        resolved: { ...resolvedFromEntry(entry),
          display: token.normalized },
        formStyle: "derived",
        constructionSenseId: entry.senses[0].id,
      });
    }
  }
  const entry = placeWordCatalogEntry(key);
  if (entry) {
    const abbreviation = entry.abbreviations.find(
      (a) => a.toLowerCase() === token.normalized) ?? null;
    const possessive = /['’]s$/.test(token.text) &&
      normalizePlaceWordForm(key.replace(/'s$/g, "")) !== key;
    const isPlural = token.normalized === pluralOf(entry.display) ||
      (entry.display === "foot" && token.normalized === "feet");
    const formStyle: PlaceFormStyle = abbreviation !== null
      ? "abbreviation"
      : possessive
        ? "possessive"
        : entry.components.length > 1
          ? "hyphenated-compound"
          : isPlural && token.normalized !== entry.display
            ? "plural"
            : "plain-word";
    return baseMatch({
      tokenLength: 1,
      resolved: resolvedFromEntry(entry),
      formStyle,
      abbreviation,
    });
  }
  // Candidate compound: ember-hollow, moon-gate.
  if (token.pieces.length >= 2) {
    const headPiece = token.pieces[token.pieces.length - 1];
    const headEntry = placeWordCatalogEntry(headPiece);
    const firstPiece = token.pieces[0];
    if (headEntry && HEAD_KINDS.has(headEntry.kind) &&
      !(firstPiece in QUANTITY_WORDS) &&
      !HYPHEN_MODIFIER_TAILS.has(headPiece)) {
      const resolved = syntheticResolved(
        token.normalized,
        headEntry.kind, headEntry.scale, headEntry.enclosure,
        headEntry.setting,
        `an unknown hyphenated compound ending in ${headPiece}, read as a candidate place form in the passage`,
        [
          sense("candidate-place", "candidate place",
            `a coined or compound place built on ${headPiece}, unconfirmed by the catalog`,
            ["in", "at", "to", "from", "near"], { spatial: true }),
          sense("other-compound", "other compound",
            "a compound doing other work: a name, a quality, or a thing rather than a place",
            ["said", "wore", "named", "called"]),
        ],
        headEntry.display,
      );
      return baseMatch({
        tokenLength: 1,
        resolved,
        formStyle: "candidate-compound",
        known: false,
        candidateReason:
          `candidate compound: unknown hyphenated compound ending ` +
          `in ${headPiece}; the shape suggests place work and the ` +
          `catalog cannot confirm it`,
        candidateHead: { piece: headPiece, entry: headEntry },
      });
    }
  }
  return null;
}

function lexiconMatch(
  text: string, tokens: PlaceWordToken[], i: number,
  lexicon: readonly PlaceCatalogEntry[],
): PlaceMatch | null {
  let best: PlaceMatch | null = null;
  for (const entry of lexicon) {
    const length = entry.components.length;
    if (i + length > tokens.length) continue;
    if (length > 1 && !adjacent(text, tokens, i, i + length - 1)) {
      continue;
    }
    const key = sequenceKey(tokens, i, length);
    const pluralKey = length === 1
      ? pluralOf(entry.display) : null;
    if (key === entry.display || key === pluralKey) {
      const formStyle: PlaceFormStyle = key === pluralKey &&
        key !== entry.display
        ? "plural"
        : length > 1 ? "spaced-phrase" : "plain-word";
      if (!best || length > best.tokenLength) {
        best = baseMatch({
          tokenLength: length,
          resolved: resolvedFromEntry(entry),
          formStyle,
        });
      }
    }
  }
  return best;
}

interface SenseContext {
  previous: string[];
  next: string[];
  capitalized: boolean;
  sentenceInitial: boolean;
  surfacePieces: string[];
  nextCapitalized: boolean;
  prevCapitalizedOrDigit: boolean;
  prevIsDigit: boolean;
}

function senseActive(itemSense: PlaceSense, ctx: SenseContext): boolean {
  if (itemSense.surfaces &&
    !itemSense.surfaces.some((s) => ctx.surfacePieces.includes(s))) {
    return false;
  }
  if (itemSense.capitalization === "capitalized" &&
    !ctx.capitalized) return false;
  if (itemSense.capitalization === "lowercase" &&
    ctx.capitalized && !ctx.sentenceInitial) return false;
  const gate = itemSense.gate;
  if (gate) {
    if (gate.preceding &&
      !gate.preceding.every((word, k) =>
        ctx.previous[ctx.previous.length - gate.preceding!.length + k] ===
          word)) return false;
    if (gate.following &&
      !gate.following.every((word, k) => ctx.next[k] === word)) {
      return false;
    }
    if (gate.cuesAny) {
      const nearby = [...ctx.previous.slice(-4), ...ctx.next.slice(0, 4)];
      if (!gate.cuesAny.some((cue) => nearby.includes(cue))) {
        return false;
      }
    }
  }
  return true;
}

function computeLean(
  match: PlaceMatch,
  senses: readonly PlaceSense[],
  ctx: SenseContext,
  knownSenses: Readonly<Record<string, string>>,
  displayKey: string,
  surfaceKey: string,
): PlaceLean | null {
  if (senses.length <= 1) return null;
  const nearby = [...ctx.previous.slice(-6), ...ctx.next.slice(0, 6)];
  const cueCounts: Record<string, number> = {};
  const scores = new Map<string, { score: number; construction: number }>();
  for (const itemSense of senses) {
    const count = itemSense.cues.filter(
      (cue) => nearby.includes(cue)).length;
    cueCounts[itemSense.id] = count;
    scores.set(itemSense.id, { score: count, construction: 0 });
  }
  const add = (senseId: string, points: number) => {
    const row = scores.get(senseId);
    if (row) {
      row.score += points;
      row.construction += points;
    }
  };
  const primary = senses[0];
  const verbSenses = senses.filter((s) => s.grammar === "verb");
  const nounSenses = senses.filter((s) => s.grammar === "noun");
  const spatialSenses = senses.filter((s) => s.spatial);
  const prev = ctx.previous[ctx.previous.length - 1];
  const prev2 = ctx.previous[ctx.previous.length - 2];
  const next = ctx.next[0];

  if (match.constructionSenseId) add(match.constructionSenseId, 5);

  // Immediate neighbors are the strongest collocation evidence:
  // bank account, tennis court, river bank, savings bank.
  for (const itemSense of senses) {
    if (next !== undefined && itemSense.cues.includes(next) &&
      !PLACE_CUES.includes(next)) add(itemSense.id, 4);
    if (prev !== undefined && itemSense.cues.includes(prev) &&
      !PLACE_CUES.includes(prev)) add(itemSense.id, 4);
  }

  // Set constructions whose shape carries the reading.
  if (displayKey === "spring" && prev === "in" && next !== "water") {
    add("season", 8);
  }
  if (displayKey === "court" && prev === "in") add("law", 8);
  if (displayKey === "school" && (prev === "in" || prev === "at")) {
    add("institution", 8);
  }
  if (displayKey === "office" && prev === "in") add("role", 8);
  if (displayKey === "state" && prev !== undefined &&
    DETERMINERS.has(prev) && prev2 === "in") add("condition", 8);
  if (displayKey === "country" && prev === "the" && prev2 === "in") {
    add("rural-land", 8);
  }
  if (displayKey === "space" && prev === "in") add("outer-space", 8);
  if (displayKey === "space" && next === "between") add("gap-blank", 8);

  // Abbreviation dress: St. Mary beside Oak St., Dr. Lee beside
  // Oak Dr., 6 ft beside Ft. Wayne, Mt. Rainier beside a height.
  if (match.formStyle === "abbreviation" && match.abbreviation) {
    const abbr = match.abbreviation.toLowerCase();
    const nextCapitalized = ctx.nextCapitalized;
    const prevCapitalizedOrDigit = ctx.prevCapitalizedOrDigit;
    if (abbr === "st") {
      if (nextCapitalized) add("saint-abbreviation", 5);
      else if (prevCapitalizedOrDigit) add(primary.id, 5);
    } else if (abbr === "dr") {
      if (nextCapitalized) add("doctor-abbreviation", 5);
      else if (prevCapitalizedOrDigit) add(primary.id, 5);
    } else if (abbr === "ft") {
      if (ctx.prevIsDigit) add("feet-abbreviation", 5);
      else if (nextCapitalized) add(primary.id, 5);
    } else if (abbr === "mt") {
      if (nextCapitalized) add("mount-abbreviation", 5);
      else if (ctx.prevIsDigit) add(primary.id, 5);
    }
  }

  const directVerbLead = prev !== undefined && MODALS.has(prev);
  if (directVerbLead && verbSenses.length > 0) {
    for (const itemSense of verbSenses) add(itemSense.id, 5);
  }
  if (prev !== undefined && SUBJECT_PRONOUNS.has(prev) &&
    verbSenses.length > 0) {
    for (const itemSense of verbSenses) add(itemSense.id, 3);
  }
  if (next !== undefined && OBJECT_LEADS.has(next) &&
    verbSenses.length > 0 &&
    (ctx.sentenceInitial || directVerbLead ||
      (prev !== undefined && SUBJECT_PRONOUNS.has(prev)))) {
    for (const itemSense of verbSenses) add(itemSense.id, 3);
  }

  const determinerBefore = prev !== undefined &&
    DETERMINERS.has(prev);
  if (determinerBefore) {
    for (const itemSense of nounSenses) add(itemSense.id, 2);
  }
  const locativeBefore =
    (prev !== undefined && LOCATIVE_PREPS.has(prev) &&
      !(prev === "to" && verbSenses.length > 0)) ||
    (determinerBefore && prev2 !== undefined &&
      LOCATIVE_PREPS.has(prev2));
  if (locativeBefore) {
    for (const itemSense of spatialSenses) add(itemSense.id, 3);
    const otherImmediateCue = senses.some((itemSense) =>
      itemSense.id !== primary.id &&
      ((next !== undefined && itemSense.cues.includes(next)) ||
        (prev !== undefined && itemSense.cues.includes(prev))));
    if (!otherImmediateCue && primary.spatial) add(primary.id, 2);
  }
  if (prev !== undefined &&
    (MODIFIER_SET.has(prev) || prev in PLACE_DERIVED_FORMS) &&
    primary.spatial) {
    add(primary.id, 3);
  }

  const nameSense = senses.find((s) => s.id === "given-name");
  if (nameSense && ctx.capitalized && !ctx.sentenceInitial) {
    if (next !== undefined && NAME_FOLLOW_VERBS.has(next)) {
      add(nameSense.id, 5);
    } else if (prev !== undefined &&
      ["mr", "mrs", "ms", "miss", "dr"].includes(prev)) {
      add(nameSense.id, 5);
    }
  }

  const callerChoice = knownSenses[displayKey] ??
    knownSenses[surfaceKey];
  if (callerChoice !== undefined) {
    const chosen = senses.find((s) =>
      s.id === callerChoice || s.label === callerChoice);
    if (chosen) {
      return {
        leaningSenseId: chosen.id,
        source: "caller-knowledge",
        cueCounts,
      };
    }
  }

  let bestId: string | null = null;
  let bestScore = 0;
  let tied = false;
  for (const itemSense of senses) {
    const row = scores.get(itemSense.id)!;
    if (row.score > bestScore) {
      bestScore = row.score;
      bestId = itemSense.id;
      tied = false;
    } else if (row.score === bestScore && row.score > 0) {
      tied = true;
    }
  }
  if (bestId === null || tied) {
    return { leaningSenseId: null, source: "open", cueCounts };
  }
  const winner = scores.get(bestId)!;
  return {
    leaningSenseId: bestId,
    source: winner.construction > 0 ? "construction" : "cue-words",
    cueCounts,
  };
}

function roleFor(
  match: PlaceMatch, previous: string[],
): PlaceRole {
  const resolved = match.resolved;
  if (resolved.kind === "relative" &&
    (resolved.grammar === "adverb" ||
      resolved.grammar === "preposition")) {
    return "relation";
  }
  const prev = previous[previous.length - 1];
  const prev2 = previous[previous.length - 2];
  const prev3 = previous[previous.length - 3];
  if (prev !== undefined && DETERMINERS.has(prev) &&
    prev2 === "to" && prev3 === "next") return "proximity";
  if (prev !== undefined && DETERMINERS.has(prev) &&
    prev2 === "of" && prev3 === "out") return "source";
  if (prev !== undefined && DETERMINERS.has(prev) &&
    prev2 === "of" && prev3 === "front") return "proximity";
  const prep = prev !== undefined && ROLE_BY_PREP[prev]
    ? prev
    : prev !== undefined && DETERMINERS.has(prev) &&
        prev2 !== undefined && ROLE_BY_PREP[prev2]
      ? prev2
      : null;
  return prep ? ROLE_BY_PREP[prep] : "standalone";
}

export function findPlaceWordForms(
  text: string,
  options: PlaceWordOptions = {},
): PlaceWordOccurrence[] {
  const tokens = tokenizePlaceWordText(text);
  const lexicon = sanitizePlaceLexicon(options.lexicon ?? [])
    .map(lexiconEntry);
  const knownSenses: Record<string, string> = {};
  for (const [key, value] of Object.entries(options.knownSenses ?? {})) {
    knownSenses[normalizePlaceWordForm(key)] = value;
  }
  const includeCandidates = options.includeCandidates !== false;
  const includeAmbiguous = options.includeAmbiguousCandidates !== false;
  const occurrences: PlaceWordOccurrence[] = [];

  const emit = (match: PlaceMatch, i: number): void => {
    const startToken = tokens[i];
    const endToken = tokens[i + match.tokenLength - 1];
    const surface = text.slice(startToken.start, endToken.end);
    const previousTokens = tokens.slice(Math.max(0, i - 8), i);
    const nextTokens = tokens.slice(
      i + match.tokenLength, i + match.tokenLength + 8);
    const previous = previousTokens.flatMap((t) => t.pieces);
    const next = nextTokens.flatMap((t) => t.pieces);
    const surfacePieces = tokens
      .slice(i, i + match.tokenLength)
      .flatMap((t) => t.pieces);
    const ctx: SenseContext & {
      nextCapitalized: boolean;
      prevCapitalizedOrDigit: boolean;
      prevIsDigit: boolean;
    } = {
      previous,
      next,
      capitalized: startToken.capitalized,
      sentenceInitial: startToken.sentenceInitial,
      surfacePieces,
      nextCapitalized: nextTokens[0]?.capitalized ?? false,
      prevCapitalizedOrDigit:
        (previousTokens[previousTokens.length - 1]?.capitalized ??
          false) ||
        (previousTokens[previousTokens.length - 1]?.isDigitForm ??
          false),
      prevIsDigit:
        previousTokens[previousTokens.length - 1]?.isDigitForm ??
        false,
    };
    let senses = match.resolved.senses.filter(
      (itemSense) => senseActive(itemSense, ctx));
    if (senses.length === 0) senses = [match.resolved.senses[0]];
    const lean = computeLean(
      match, senses, ctx, knownSenses,
      normalizePlaceWordForm(match.resolved.display),
      normalizePlaceWordForm(surface),
    );
    const ambiguous = senses.length > 1;
    if (!includeAmbiguous && ambiguous) {
      const leaning = senses.find(
        (s) => s.id === lean?.leaningSenseId);
      if (!leaning?.spatial) return;
    }
    const properNameCandidate =
      match.formStyle === "proper-name-candidate" ||
      match.formStyle === "proper-phrase" ||
      match.formStyle === "address" ||
      (startToken.capitalized && !startToken.sentenceInitial &&
        NAMEABLE.has(match.resolved.display));
    occurrences.push({
      surface,
      normalized: normalizePlaceWordForm(surface),
      display: match.resolved.display,
      start: startToken.start,
      end: endToken.end,
      lineIndex: startToken.lineIndex,
      sentenceIndex: startToken.sentenceIndex,
      sentenceInitial: startToken.sentenceInitial,
      tokenIndexStart: i,
      tokenIndexEnd: i + match.tokenLength,
      kind: match.resolved.kind,
      scale: match.resolved.scale,
      enclosure: match.resolved.enclosure,
      setting: match.resolved.setting,
      register: match.resolved.register,
      grammar: match.resolved.grammar,
      components: match.resolved.components,
      headForm: match.resolved.headForm,
      modifiers: match.modifiers,
      possessor: match.possessor,
      formStyle: match.formStyle,
      role: roleFor(match, previous),
      known: match.known,
      candidateReason: match.candidateReason,
      entryId: match.resolved.entryId,
      gloss: match.resolved.gloss,
      senses,
      ambiguous,
      capitalized: startToken.capitalized,
      properNameCandidate,
      isHyphenated: /[a-z]-[a-z]/i.test(surface),
      abbreviation: match.abbreviation,
      quantityValue: match.quantityValue,
      quantityUnit: match.quantityUnit,
      direction: match.direction,
      exactness: match.exactness,
      exactnessMarker: match.exactnessMarker,
      numberedLabel: match.numberedLabel,
      addressNumber: match.addressNumber,
      properName: match.properName,
      precedingWord: previous[previous.length - 1] ?? null,
      followingWord: next[0] ?? null,
      lean,
    });
  };

  let i = 0;
  while (i < tokens.length) {
    const previous = tokens[i - 1]?.normalized;
    const match =
      lexiconMatch(text, tokens, i, lexicon) ??
      addressMatch(text, tokens, i) ??
      numberedMatch(text, tokens, i) ??
      distanceMatch(text, tokens, i) ??
      catalogPhraseMatch(text, tokens, i) ??
      genericProperMatch(text, tokens, i) ??
      properRouteMatch(text, tokens, i) ??
      (previous !== undefined && LOCATIVE_PREPS.has(previous) &&
        tokens[i].capitalized
        ? properCandidateMatch(text, tokens, i)
        : null) ??
      possessivePhraseMatch(text, tokens, i) ??
      modifierPhraseMatch(text, tokens, i) ??
      singleMatch(tokens, i) ??
      properCandidateMatch(text, tokens, i);
    if (!match) {
      i += 1;
      continue;
    }
    if (!match.known && !includeCandidates) {
      if (match.candidateHead) {
        const token = tokens[i];
        const piece = match.candidateHead.piece;
        const at = token.normalized.lastIndexOf(piece);
        const headMatch = baseMatch({
          tokenLength: 1,
          resolved: resolvedFromEntry(match.candidateHead.entry),
          formStyle: "plain-word",
        });
        // Emit only the head piece, with its own offsets, by
        // narrowing the surface through a one-token re-emit.
        const before = occurrences.length;
        emit(headMatch, i);
        if (occurrences.length > before) {
          const occurrence = occurrences[occurrences.length - 1];
          occurrence.surface = text.slice(
            token.start + at, token.start + at + piece.length);
          occurrence.normalized = piece;
          occurrence.start = token.start + at;
          occurrence.end = token.start + at + piece.length;
          occurrence.isHyphenated = false;
        }
      }
      i += match.tokenLength;
      continue;
    }
    emit(match, i);
    i += match.tokenLength;
  }
  return occurrences;
}

/**
 * Read one standalone surface as a place form, or null when the
 * surface is not one whole place form ("kitchen table" is two
 * forms, "morning coffee" is none in this catalog).
 */
export function parsePlaceWordSurface(
  surface: string,
  options: PlaceWordOptions = {},
): PlaceWordOccurrence | null {
  const trimmed = surface.trim();
  if (!trimmed) return null;
  const forms = findPlaceWordForms(trimmed, options);
  if (forms.length !== 1) return null;
  const form = forms[0];
  const covered = trimmed.slice(form.start, form.end);
  const rest = (trimmed.slice(0, form.start) +
    trimmed.slice(form.end)).trim().replace(/^[.,;:!?]+|[.,;:!?]+$/g, "");
  if (rest !== "") return null;
  if (normalizePlaceWordForm(covered) !==
    normalizePlaceWordForm(trimmed)) return null;
  return form;
}

/** Ambiguity readings for a passage, one row per ambiguous form. */
export interface PlaceAmbiguity {
  key: string;
  surface: string;
  display: string;
  senses: readonly PlaceSense[];
  leaningSenseId: string | null;
  source: PlaceLean["source"];
  cueCounts: Readonly<Record<string, number>>;
  start: number;
  end: number;
}

export function placeWordAmbiguities(
  text: string,
  options: PlaceWordOptions = {},
): PlaceAmbiguity[] {
  return findPlaceWordForms(text, options)
    .filter((occurrence) => occurrence.ambiguous)
    .map((occurrence) => ({
      key: normalizePlaceWordForm(occurrence.display),
      surface: occurrence.surface,
      display: occurrence.display,
      senses: occurrence.senses,
      leaningSenseId: occurrence.lean?.leaningSenseId ?? null,
      source: occurrence.lean?.source ?? "open",
      cueCounts: occurrence.lean?.cueCounts ?? {},
      start: occurrence.start,
      end: occurrence.end,
    }));
}

// ---------------------------------------------------------------------------
// Passage profile
// ---------------------------------------------------------------------------

export const DEFAULT_PLACE_WORD_SMALL_SAMPLE_OCCURRENCES = 10;
export const DEFAULT_PLACE_WORD_MAX_EVIDENCE = 200;
export const DEFAULT_PLACE_WORD_MAX_WORDS = 60000;

export interface PlaceWordProfileOptions extends PlaceWordOptions {
  maxEvidence?: number;
  maxWords?: number;
}

export interface PlaceWordCount<T extends string = string> {
  value: T;
  count: number;
  share: number | null;
}

export interface PlaceWordFormCount {
  form: string;
  count: number;
}

export interface PlaceWordProfile {
  totalWords: number;
  totalOccurrences: number;
  settledOccurrences: number;
  ambiguousOccurrences: number;
  candidateOccurrences: number;
  properNameCandidates: number;
  addressOccurrences: number;
  numberedOccurrences: number;
  distanceOccurrences: number;
  phraseOccurrences: number;
  distinctForms: number;
  densityPer100Words: number | null;
  byKind: PlaceWordCount<PlaceWordKind>[];
  byScale: PlaceWordCount<PlaceScale>[];
  byEnclosure: PlaceWordCount<PlaceEnclosure>[];
  bySetting: PlaceWordCount<PlaceSetting>[];
  byRegister: PlaceWordCount<PlaceRegister>[];
  byFormStyle: PlaceWordCount<PlaceFormStyle>[];
  byRole: PlaceWordCount<PlaceRole>[];
  kindsPresent: PlaceWordKind[];
  scalesPresent: PlaceScale[];
  dominantKind: PlaceWordKind | null;
  indoorShare: number | null;
  outdoorShare: number | null;
  enclosedShare: number | null;
  openShare: number | null;
  intimateOrRoomShare: number | null;
  regionalOrWiderShare: number | null;
  ambiguousForms: string[];
  topForms: PlaceWordFormCount[];
  evidence: PlaceWordOccurrence[];
  smallSample: boolean;
  truncated: boolean;
  notes: string[];
}

function clampPositive(
  value: number | undefined, fallback: number, max: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.max(0, Math.min(max, Math.floor(value)));
}

function countRows<T extends string>(
  values: readonly T[],
  occurrences: readonly PlaceWordOccurrence[],
  pick: (occurrence: PlaceWordOccurrence) => T | null,
): PlaceWordCount<T>[] {
  const total = occurrences.length;
  return values.map((value) => {
    const count = occurrences.filter(
      (occurrence) => pick(occurrence) === value).length;
    return {
      value,
      count,
      share: total === 0 ? null : count / total,
    };
  });
}

function shareOf(
  occurrences: readonly PlaceWordOccurrence[],
  predicate: (occurrence: PlaceWordOccurrence) => boolean,
): number | null {
  if (occurrences.length === 0) return null;
  return occurrences.filter(predicate).length / occurrences.length;
}

export function analyzePlaceWordProfile(
  text: string,
  options: PlaceWordProfileOptions = {},
): PlaceWordProfile {
  const maxWords = clampPositive(
    options.maxWords, DEFAULT_PLACE_WORD_MAX_WORDS, 1000000);
  const maxEvidence = clampLimit(
    options.maxEvidence, DEFAULT_PLACE_WORD_MAX_EVIDENCE);
  const tokens = tokenizePlaceWordText(text);
  const truncated = tokens.length > maxWords;
  const totalWords = Math.min(tokens.length, maxWords);
  const readText = truncated && maxWords > 0
    ? text.slice(0, tokens[maxWords - 1].end)
    : truncated ? "" : text;
  const occurrences = findPlaceWordForms(readText, options);
  const total = occurrences.length;

  const byKind = countRows(PLACE_WORD_KINDS, occurrences, (o) => o.kind);
  const byScale = countRows(PLACE_SCALES, occurrences, (o) => o.scale);
  const byEnclosure = countRows(
    PLACE_ENCLOSURES, occurrences, (o) => o.enclosure);
  const bySetting = countRows(
    PLACE_SETTINGS, occurrences, (o) => o.setting);
  const byRegister = countRows(
    PLACE_REGISTERS, occurrences, (o) => o.register);
  const byFormStyle = countRows(
    PLACE_FORM_STYLES, occurrences, (o) => o.formStyle);
  const byRole = countRows(PLACE_ROLES, occurrences, (o) => o.role);

  const formCounts = new Map<string, number>();
  for (const occurrence of occurrences) {
    const form = normalizePlaceWordForm(occurrence.display);
    formCounts.set(form, (formCounts.get(form) ?? 0) + 1);
  }
  const topForms = [...formCounts.entries()]
    .map(([form, count]) => ({ form, count }))
    .sort((a, b) => b.count - a.count || a.form.localeCompare(b.form))
    .slice(0, 10);

  const settledOccurrences = occurrences.filter((occurrence) => {
    if (!occurrence.known) return false;
    if (!occurrence.ambiguous) return true;
    const leaning = occurrence.senses.find(
      (s) => s.id === occurrence.lean?.leaningSenseId);
    return leaning?.spatial === true &&
      occurrence.lean?.source !== "open";
  }).length;
  const ambiguousOccurrences = occurrences.filter(
    (o) => o.ambiguous).length;
  const candidateOccurrences = occurrences.filter(
    (o) => !o.known).length;
  const properNameCandidates = occurrences.filter(
    (o) => o.properNameCandidate).length;
  const addressOccurrences = occurrences.filter(
    (o) => o.formStyle === "address").length;
  const numberedOccurrences = occurrences.filter(
    (o) => o.formStyle === "numbered-place").length;
  const distanceOccurrences = occurrences.filter(
    (o) => o.formStyle === "distance-phrase").length;
  const phraseOccurrences = occurrences.filter((o) =>
    o.formStyle === "spaced-phrase" ||
    o.formStyle === "modifier-phrase" ||
    o.formStyle === "possessive-phrase" ||
    o.formStyle === "distance-phrase" ||
    o.formStyle === "numbered-place" ||
    o.formStyle === "address" ||
    o.formStyle === "proper-phrase").length;

  const kindsPresent = PLACE_WORD_KINDS.filter(
    (kind) => byKind.find((row) => row.value === kind)!.count > 0);
  const scalesPresent = PLACE_SCALES.filter(
    (scale) => byScale.find((row) => row.value === scale)!.count > 0);
  const dominantKind = total === 0 ? null
    : [...byKind].sort((a, b) => b.count - a.count ||
        PLACE_WORD_KINDS.indexOf(a.value) -
          PLACE_WORD_KINDS.indexOf(b.value))[0].value;

  const indoorShare = shareOf(occurrences, (o) => o.setting === "indoor");
  const outdoorShare = shareOf(
    occurrences, (o) => o.setting === "outdoor");
  const enclosedShare = shareOf(
    occurrences, (o) => o.enclosure === "enclosed");
  const openShare = shareOf(occurrences, (o) => o.enclosure === "open");
  const intimateOrRoomShare = shareOf(occurrences,
    (o) => o.scale === "intimate" || o.scale === "room");
  const regionalOrWiderShare = shareOf(occurrences,
    (o) => PLACE_SCALE_RANK[o.scale] >= PLACE_SCALE_RANK.regional);

  const ambiguousForms = [...new Set(occurrences
    .filter((o) => o.ambiguous)
    .map((o) => normalizePlaceWordForm(o.display)))].sort();
  const smallSample =
    total < DEFAULT_PLACE_WORD_SMALL_SAMPLE_OCCURRENCES;

  const notes: string[] = [];
  if (total === 0) {
    notes.push(
      "No place forms from the catalog or the caller lexicon " +
      "appear in this passage; the texture count is empty.");
  }
  if (smallSample && total > 0) {
    notes.push(
      `Small sample: ${total} place form${total === 1 ? "" : "s"} ` +
      `carry the shares in this profile, so each share moves ` +
      `in large steps.`);
  }
  if (indoorShare !== null && outdoorShare !== null &&
    indoorShare > 0 && outdoorShare > 0) {
    notes.push(
      "Indoor and outdoor wording sit side by side in this " +
      "passage, roofed rooms beside open ground.");
  }
  if (enclosedShare !== null && openShare !== null &&
    enclosedShare > 0 && openShare > 0) {
    notes.push(
      "Enclosed and open space share the passage, walled " +
      "interiors beside unbounded or open-air stretches.");
  }
  if (intimateOrRoomShare !== null && regionalOrWiderShare !== null &&
    intimateOrRoomShare > 0 && regionalOrWiderShare > 0) {
    notes.push(
      "The scale range runs from intimate or room-sized space " +
      "to regional or wider geography in one passage.");
  }
  const routeCount = byKind.find((r) => r.value === "route")!.count;
  const boundaryCount = byKind.find(
    (r) => r.value === "boundary")!.count;
  if (routeCount > 0 && boundaryCount > 0) {
    notes.push(
      "Routes and boundaries appear together, ways through " +
      "space beside the edges that divide it.");
  }
  if (candidateOccurrences > 0) {
    notes.push(
      `${candidateOccurrences} candidate form` +
      `${candidateOccurrences === 1 ? "" : "s"} stay open: ` +
      `proper names, address shapes, or compounds the catalog ` +
      `cannot confirm.`);
  }
  const openAmbiguous = occurrences.filter(
    (o) => o.ambiguous && o.lean?.leaningSenseId === null).length;
  if (openAmbiguous > 0) {
    notes.push(
      `${openAmbiguous} ambiguous form` +
      `${openAmbiguous === 1 ? "" : "s"} carry no lean from ` +
      `nearby words or construction; the readings stay open.`);
  }
  if (distanceOccurrences > 0 || numberedOccurrences > 0) {
    notes.push(
      "Distance or numbered-place dress pins some of the " +
      "geography by measure or by label rather than by name.");
  }
  if (truncated) {
    notes.push(
      `The passage was capped at ${maxWords} words for this ` +
      `profile; later place forms sit outside the count.`);
  }

  return {
    totalWords,
    totalOccurrences: total,
    settledOccurrences,
    ambiguousOccurrences,
    candidateOccurrences,
    properNameCandidates,
    addressOccurrences,
    numberedOccurrences,
    distanceOccurrences,
    phraseOccurrences,
    distinctForms: formCounts.size,
    densityPer100Words: totalWords === 0
      ? null : (total / totalWords) * 100,
    byKind,
    byScale,
    byEnclosure,
    bySetting,
    byRegister,
    byFormStyle,
    byRole,
    kindsPresent,
    scalesPresent,
    dominantKind,
    indoorShare,
    outdoorShare,
    enclosedShare,
    openShare,
    intimateOrRoomShare,
    regionalOrWiderShare,
    ambiguousForms,
    topForms,
    evidence: occurrences.slice(0, maxEvidence),
    smallSample,
    truncated,
    notes,
  };
}

// ---------------------------------------------------------------------------
// Comparison and segments
// ---------------------------------------------------------------------------

export interface PlaceWordProfileDelta<T extends string = string> {
  value: T;
  aShare: number | null;
  bShare: number | null;
  delta: number | null;
}

export interface PlaceWordProfileComparison {
  a: PlaceWordProfile;
  b: PlaceWordProfile;
  formsInBoth: string[];
  formsOnlyInA: string[];
  formsOnlyInB: string[];
  kindDeltas: PlaceWordProfileDelta<PlaceWordKind>[];
  scaleDeltas: PlaceWordProfileDelta<PlaceScale>[];
  enclosureDeltas: PlaceWordProfileDelta<PlaceEnclosure>[];
  settingDeltas: PlaceWordProfileDelta<PlaceSetting>[];
  registerDeltas: PlaceWordProfileDelta<PlaceRegister>[];
  formStyleDeltas: PlaceWordProfileDelta<PlaceFormStyle>[];
  roleDeltas: PlaceWordProfileDelta<PlaceRole>[];
  indoorShareDelta: number | null;
  outdoorShareDelta: number | null;
  enclosedShareDelta: number | null;
  openShareDelta: number | null;
  densityDelta: number | null;
}

function deltas<T extends string>(
  aRows: PlaceWordCount<T>[], bRows: PlaceWordCount<T>[],
): PlaceWordProfileDelta<T>[] {
  return aRows.map((aRow) => {
    const bRow = bRows.find((row) => row.value === aRow.value)!;
    return {
      value: aRow.value,
      aShare: aRow.share,
      bShare: bRow.share,
      delta: aRow.share === null || bRow.share === null
        ? null : bRow.share - aRow.share,
    };
  });
}

function shareDelta(
  a: number | null, b: number | null,
): number | null {
  return a === null || b === null ? null : b - a;
}

export function comparePlaceWordProfiles(
  a: PlaceWordProfile,
  b: PlaceWordProfile,
): PlaceWordProfileComparison {
  const aForms = new Set(a.topForms.map((row) => row.form));
  const bForms = new Set(b.topForms.map((row) => row.form));
  // Top forms are capped; recompute full form sets from evidence
  // only when evidence covers the profile, else use top forms.
  const aAll = a.evidence.length >= a.totalOccurrences
    ? new Set(a.evidence.map(
        (o) => normalizePlaceWordForm(o.display)))
    : aForms;
  const bAll = b.evidence.length >= b.totalOccurrences
    ? new Set(b.evidence.map(
        (o) => normalizePlaceWordForm(o.display)))
    : bForms;
  return {
    a,
    b,
    formsInBoth: [...aAll].filter((form) => bAll.has(form)).sort(),
    formsOnlyInA: [...aAll].filter((form) => !bAll.has(form)).sort(),
    formsOnlyInB: [...bAll].filter((form) => !aAll.has(form)).sort(),
    kindDeltas: deltas(a.byKind, b.byKind),
    scaleDeltas: deltas(a.byScale, b.byScale),
    enclosureDeltas: deltas(a.byEnclosure, b.byEnclosure),
    settingDeltas: deltas(a.bySetting, b.bySetting),
    registerDeltas: deltas(a.byRegister, b.byRegister),
    formStyleDeltas: deltas(a.byFormStyle, b.byFormStyle),
    roleDeltas: deltas(a.byRole, b.byRole),
    indoorShareDelta: shareDelta(a.indoorShare, b.indoorShare),
    outdoorShareDelta: shareDelta(a.outdoorShare, b.outdoorShare),
    enclosedShareDelta: shareDelta(a.enclosedShare, b.enclosedShare),
    openShareDelta: shareDelta(a.openShare, b.openShare),
    densityDelta: shareDelta(a.densityPer100Words, b.densityPer100Words),
  };
}

export function comparePlaceWordTexts(
  aText: string,
  bText: string,
  options: PlaceWordProfileOptions = {},
): PlaceWordProfileComparison {
  return comparePlaceWordProfiles(
    analyzePlaceWordProfile(aText, options),
    analyzePlaceWordProfile(bText, options),
  );
}

export interface PlaceWordSegmentInput {
  label: string;
  text: string;
}

export interface PlaceWordSegmentProfile {
  label: string;
  profile: PlaceWordProfile;
}

export interface PlaceWordSegmentShift {
  fromLabel: string;
  toLabel: string;
  newForms: string[];
  droppedForms: string[];
  indoorShareDelta: number | null;
  outdoorShareDelta: number | null;
  enclosedShareDelta: number | null;
  totalDelta: number;
}

export interface PlaceWordSegmentsResult {
  segments: PlaceWordSegmentProfile[];
  shifts: PlaceWordSegmentShift[];
}

/** Validate untrusted segment data; malformed rows are dropped. */
export function sanitizePlaceWordSegments(
  raw: unknown,
): PlaceWordSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const out: PlaceWordSegmentInput[] = [];
  for (const row of raw) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as Record<string, unknown>;
    const label = typeof r.label === "string" ? r.label.trim() : "";
    const text = typeof r.text === "string" ? r.text : null;
    if (!label || label.length > 80 || text === null) continue;
    out.push({ label, text });
    if (out.length >= 100) break;
  }
  return out;
}

export function analyzePlaceWordSegments(
  segments: readonly PlaceWordSegmentInput[],
  options: PlaceWordProfileOptions = {},
): PlaceWordSegmentsResult {
  const clean = sanitizePlaceWordSegments(segments);
  const profiles = clean.map((segment) => ({
    label: segment.label,
    profile: analyzePlaceWordProfile(segment.text, options),
  }));
  const shifts: PlaceWordSegmentShift[] = [];
  for (let i = 1; i < profiles.length; i += 1) {
    const comparison = comparePlaceWordProfiles(
      profiles[i - 1].profile, profiles[i].profile);
    shifts.push({
      fromLabel: profiles[i - 1].label,
      toLabel: profiles[i].label,
      newForms: comparison.formsOnlyInB,
      droppedForms: comparison.formsOnlyInA,
      indoorShareDelta: comparison.indoorShareDelta,
      outdoorShareDelta: comparison.outdoorShareDelta,
      enclosedShareDelta: comparison.enclosedShareDelta,
      totalDelta: profiles[i].profile.totalOccurrences -
        profiles[i - 1].profile.totalOccurrences,
    });
  }
  return { segments: profiles, shifts };
}

// ---------------------------------------------------------------------------
// Descriptions stay descriptive
// ---------------------------------------------------------------------------

export function describePlaceWordEntry(
  item: PlaceCatalogEntry,
): string {
  const readings = item.senses
    .map((itemSense) => itemSense.label).join(", ");
  return `${item.display} — ${item.kind}, ${item.scale} scale, ` +
    `${item.enclosure}, ${item.setting}, ${item.register}. ` +
    `${item.gloss}. Readings: ${readings}. ${item.note}` +
    (item.ambiguityNote ? ` ${item.ambiguityNote}` : "");
}

export function describePlaceWordOccurrence(
  occurrence: PlaceWordOccurrence,
): string {
  const parts: string[] = [
    `"${occurrence.surface}" — ${occurrence.display}, ` +
    `${occurrence.kind}, ${occurrence.scale} scale, ` +
    `${occurrence.enclosure}, ${occurrence.setting}, ` +
    `${occurrence.formStyle}, role ${occurrence.role}.`,
    occurrence.gloss + ".",
  ];
  if (occurrence.modifiers.length > 0) {
    parts.push(
      `Modifiers attached: ${occurrence.modifiers.join(", ")}.`);
  }
  if (occurrence.possessor) {
    parts.push(`Possessor named: ${occurrence.possessor}.`);
  }
  if (occurrence.quantityUnit !== null) {
    parts.push(
      `Distance dress: quantity ${occurrence.quantityValue ?? "open"} ` +
      `${occurrence.quantityUnit}` +
      (occurrence.direction
        ? `, direction ${occurrence.direction}` : "") +
      `, exactness ${occurrence.exactness}` +
      (occurrence.exactnessMarker
        ? ` (${occurrence.exactnessMarker})` : "") + ".");
  }
  if (occurrence.numberedLabel !== null) {
    parts.push(`Numbered label: ${occurrence.numberedLabel}.`);
  }
  if (occurrence.addressNumber !== null) {
    parts.push(
      `Address shape: number ${occurrence.addressNumber}` +
      (occurrence.properName
        ? `, name ${occurrence.properName}` : "") + ".");
  }
  if (occurrence.properName !== null &&
    occurrence.addressNumber === null) {
    parts.push(`Proper name in view: ${occurrence.properName}.`);
  }
  if (!occurrence.known && occurrence.candidateReason) {
    parts.push(`Candidate form: ${occurrence.candidateReason}.`);
  }
  if (occurrence.properNameCandidate) {
    parts.push(
      "The capital letter mid-sentence also allows a given-name " +
      "or surname reading; that reading stays a candidate.");
  }
  if (occurrence.ambiguous && occurrence.lean) {
    const labels = occurrence.senses
      .map((itemSense) => itemSense.label).join(", ");
    if (occurrence.lean.leaningSenseId === null) {
      parts.push(
        `Readings in view: ${labels}. No lean from nearby words ` +
        `or construction; the candidates stay open.`);
    } else {
      const leaning = occurrence.senses.find(
        (itemSense) => itemSense.id === occurrence.lean!.leaningSenseId);
      parts.push(
        `Readings in view: ${labels}. The evidence leans toward ` +
        `${leaning?.label ?? occurrence.lean.leaningSenseId} ` +
        `(${occurrence.lean.source}); a lean is a count of ` +
        `neighbors, never a ruling.`);
    }
  }
  return parts.join(" ");
}
