// VersoPad screenplay location depth (wave 22 / lane 5) — a
// descriptive map of the script's places as they are written: the
// names in the scene headings and what those names carry, how each
// place is described when the script arrives there and when it
// returns, and where place-names are spoken of while the script is
// somewhere else.
//
// This is the place-name companion to the neighbouring lenses:
// productionDepth counts locations for a breakdown sheet (scenes,
// pages, cast, transitions), depth.ts tallies heading parts,
// settingDepth records writer-declared settings for prose, and
// actionDepth reads the action lines as prose in general. This
// module reads the geography itself:
//   1. Name shape — every distinct base location and sublocation
//      name analysed as written: article, possessive owner, number,
//      modifiers, directionals, the place-type words it contains
//      (dwelling, transit, natural, …), its head noun, and a
//      specificity reading (generic "HOUSE", qualified "OLD HOUSE",
//      named "HARBORLIGHT INN", possessive "MARA'S HOUSE",
//      numbered "ROOM 204").
//   2. Name variants and near-names — raw forms that normalise to
//      one place ("THE HARBOR" / "HARBOR") are grouped and listed;
//      distinct names that resemble each other (one a subset of the
//      other, a shared head noun, a shared owner, a small edit
//      distance) are listed as similar-name pairs. Resemblance is
//      reported, never resolved: "LIGHTHOUSE" and "OLD LIGHTHOUSE"
//      may be one place or two, and only the writer knows.
//   3. Arrival and return — per place: first visit, returns after
//      leaving, gaps, sublocation paths under it, interior/exterior
//      and time mix, who is cued there, and how much action
//      description the first visit carries beside later visits.
//   4. Sensory signature — environment words in each scene's action
//      (weather, light, sound, smell, temperature, material,
//      vegetation, water, decay, crowd), totalled per place, so a
//      location's written atmosphere can be seen at a glance.
//   5. Mentions — tracked place-names occurring in action, dialogue,
//      lyrics, or centered text: named before the script first goes
//      there, named while there, named from elsewhere, named after
//      the last visit. Generic one-word names ("HOUSE") are not
//      tracked by default — the word occurs everywhere and would
//      drown the signal — and are listed as untracked instead.
//
// Descriptive only, throughout: a specificity reading is a surface
// shape of the name on the page, never a claim that a place is
// vivid, thin, filmable, or worth its scenes. A script that never
// leaves one generic room and a script that crosses forty named
// places are reported in the same neutral terms. Nothing here
// scores, grades, ranks places by worth, or advises.
//
// Pure functions, no deps beyond the Fountain element model and the
// detailed heading parser, no mutation of the input script. Word
// counts and mention matching strip inline [[notes]] and Fountain
// emphasis markers (they do not print); masking replaces them with
// spaces so mention spans still index into the original text.
// Locations group by a normalised name key (article dropped,
// punctuation and apostrophes removed, case folded), so spelling
// variants of one written name stay together; the display name is
// the most frequent raw form, ties broken by first appearance.
// Speaker identity groups case-insensitively; the display name is
// the first form seen. Lyrics count as spoken words unless
// includeLyrics is false.

import { parseSceneHeadingDetailed } from "./depth";
import type { DetailedSceneHeading } from "./depth";
import type { ScreenplayScript } from "./fountain";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface ScreenplayLocationDepthOptions {
  /** Edit distance at/below which two distinct location names are
   *  listed as a similar-name pair (default 2, clamped 1..3).
   *  Names shorter than four letters are never paired this way. */
  similarNameMaxEditDistance?: number;
  /** Track mentions of generic one-word names ("HOUSE") in action
   *  and dialogue too (default false; see the header note). */
  mentionGenericNames?: boolean;
  /** Count lyrics elements as spoken words and scan them for place
   *  mentions (default true). */
  includeLyrics?: boolean;
}

interface ResolvedOptions {
  similarNameMaxEditDistance: number;
  mentionGenericNames: boolean;
  includeLyrics: boolean;
}

function clampInt(
  value: number | undefined,
  fallback: number,
  min: number,
  max: number,
): number {
  if (value === undefined || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.floor(value)));
}

function resolveOptions(
  options: ScreenplayLocationDepthOptions,
): ResolvedOptions {
  return {
    similarNameMaxEditDistance: clampInt(
      options.similarNameMaxEditDistance, 2, 1, 3),
    mentionGenericNames: options.mentionGenericNames === true,
    includeLyrics: options.includeLyrics !== false,
  };
}

// ---------------------------------------------------------------------------
// Small shared helpers
// ---------------------------------------------------------------------------

function round(value: number, places: number): number {
  const factor = 10 ** places;
  return Math.round(value * factor) / factor;
}

/** Fraction 0..1 rounded to 4 places; 0 when the denominator is 0. */
function share(part: number, whole: number): number {
  return whole > 0 ? round(part / whole, 4) : 0;
}

function mean(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  return round(values.reduce((a, b) => a + b, 0) / values.length, 4);
}

function median(values: readonly number[]): number | null {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  const value = sorted.length % 2 === 1
    ? sorted[mid]
    : (sorted[mid - 1] + sorted[mid]) / 2;
  return round(value, 4);
}

/**
 * Text with inline [[notes]] and emphasis markers masked by spaces.
 * Length is preserved, so match spans index into the original text.
 * Curly apostrophes become straight ones (also length-preserving).
 */
function maskText(text: string): string {
  return text
    .replace(/\[\[[\s\S]*?\]\]/g, (match) => " ".repeat(match.length))
    .replace(/\*\*\*|\*\*|\*|___|__|_/g, (match) => " ".repeat(match.length))
    .replace(/[‘’]/g, "'");
}

function wordTokens(text: string): string[] {
  return maskText(text).toLowerCase()
    .match(/[a-z0-9]+(?:'[a-z]+)?/g) ?? [];
}

function countWords(text: string): number {
  return wordTokens(text).length;
}

function escapeRegExp(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/** Classic Levenshtein distance; inputs here are short place-names. */
function editDistance(a: string, b: string): number {
  if (a === b) return 0;
  let previous = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i += 1) {
    const current = [i];
    for (let j = 1; j <= b.length; j += 1) {
      current.push(Math.min(
        previous[j] + 1,
        current[j - 1] + 1,
        previous[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      ));
    }
    previous = current;
  }
  return previous[b.length];
}

// ---------------------------------------------------------------------------
// Place-name taxonomy
// ---------------------------------------------------------------------------

/** What kind of place a name's words point at. Multi-label: one name
 *  can hold several ("HARBORLIGHT INN" is hospitality; "CEDAR
 *  STREET" is transit). A token listed under two categories counts
 *  for both ("STATION" is transit and civic in different scripts;
 *  the surface word is all that is read). */
export const SCREENPLAY_LOCATION_PLACE_TYPES = [
  "dwelling",
  "room",
  "workplace",
  "commercial",
  "hospitality",
  "medical",
  "education",
  "civic",
  "sacred",
  "transit",
  "vehicle",
  "natural",
  "industrial",
  "recreation",
  "threshold",
] as const;

export type ScreenplayLocationPlaceType =
  (typeof SCREENPLAY_LOCATION_PLACE_TYPES)[number];

export interface ScreenplayLocationPlaceTypeDef {
  label: string;
  /** Uppercase name tokens read as this kind of place. */
  tokens: readonly string[];
}

export const SCREENPLAY_LOCATION_PLACE_TYPE_DEFS: Record<
  ScreenplayLocationPlaceType,
  ScreenplayLocationPlaceTypeDef
> = {
  dwelling: {
    label: "Dwelling",
    tokens: [
      "HOUSE", "HOME", "APARTMENT", "FLAT", "COTTAGE", "CABIN",
      "MANSION", "VILLA", "BUNGALOW", "FARMHOUSE", "TOWNHOUSE", "DUPLEX",
      "CONDO", "LOFT", "RESIDENCE", "HUT", "SHACK", "TRAILER",
      "ESTATE", "MANOR", "PALACE", "CASTLE", "PENTHOUSE", "BROWNSTONE",
      "RANCH", "FARM", "HOMESTEAD", "LODGE", "CHALET", "IGLOO",
      "TENT", "CAMPSITE", "DORMITORY", "DORM", "BARRACKS", "CELL",
      "QUARTERS", "ABODE", "DWELLING", "CABANA", "BUNKER",
    ],
  },
  room: {
    label: "Room / interior space",
    tokens: [
      "KITCHEN", "BEDROOM", "BATHROOM", "HALLWAY", "CORRIDOR", "STAIRWELL",
      "STAIRCASE", "BASEMENT", "ATTIC", "CELLAR", "PANTRY", "CLOSET",
      "NURSERY", "STUDY", "DEN", "FOYER", "LOBBY", "PORCH",
      "BALCONY", "TERRACE", "DECK", "PATIO", "GARAGE", "ROOM",
      "HALL", "CHAMBER", "PARLOR", "PARLOUR", "DINING", "LIVING", "WARD",
      "BATH", "SHOWER", "TOILET", "LAUNDRY", "MUDROOM", "SUNROOM",
      "GREENHOUSE", "CONSERVATORY", "VAULT", "WARDROBE", "LANDING", "MEZZANINE",
      "GALLERY", "ARCADE", "COURTYARD", "ATRIUM", "VESTIBULE", "ANTECHAMBER",
    ],
  },
  workplace: {
    label: "Workplace",
    tokens: [
      "OFFICE", "STUDIO", "WORKSHOP", "HEADQUARTERS", "NEWSROOM", "LABORATORY",
      "LAB", "DESK", "CUBICLE", "BOARDROOM", "CONFERENCE", "SHOWROOM",
      "STOREROOM", "STORAGE", "ARCHIVE", "PRINTSHOP", "DARKROOM", "CONTROL",
      "BOOTH", "COUNTER", "RECEPTION", "WORKPLACE", "ATELIER", "OBSERVATORY",
    ],
  },
  commercial: {
    label: "Commercial",
    tokens: [
      "SHOP", "STORE", "MARKET", "BAKERY", "BOOKSTORE", "MALL",
      "BAZAAR", "STALL", "KIOSK", "DELI", "GROCERY", "BUTCHER",
      "FLORIST", "JEWELER", "JEWELLER", "PAWNSHOP", "SALON", "BARBERSHOP",
      "LAUNDROMAT", "PHARMACY", "BOUTIQUE", "OUTLET", "SUPERMARKET", "HARDWARE",
      "ANTIQUE", "THRIFT", "LIQUOR", "TOBACCO", "NEWSSTAND", "STAND",
      "EMPORIUM", "MART",
    ],
  },
  hospitality: {
    label: "Hospitality / food & drink",
    tokens: [
      "HOTEL", "MOTEL", "INN", "RESORT", "RESTAURANT", "CAFE",
      "CAFÉ", "DINER", "BAR", "PUB", "TAVERN", "BISTRO",
      "CANTINA", "BREWERY", "WINERY", "DISTILLERY", "COFFEEHOUSE", "TEAHOUSE",
      "HOSTEL", "LODGE", "SALOON", "SPEAKEASY", "NIGHTCLUB", "CLUB",
      "LOUNGE", "EATERY", "KITCHEN", "GRILL", "PIZZERIA", "SUSHI",
    ],
  },
  medical: {
    label: "Medical",
    tokens: [
      "HOSPITAL", "CLINIC", "WARD", "INFIRMARY", "PHARMACY", "ASYLUM",
      "SANATORIUM", "MORGUE", "OPERATING", "EMERGENCY", "SURGERY", "DENTAL",
      "VETERINARY", "HOSPICE", "REHAB", "LABORATORY", "LAB", "AUTOPSY",
      "NURSERY", "ICU",
    ],
  },
  education: {
    label: "Education",
    tokens: [
      "SCHOOL", "UNIVERSITY", "COLLEGE", "CLASSROOM", "LIBRARY", "ACADEMY",
      "KINDERGARTEN", "CAMPUS", "LECTURE", "SEMINARY", "GYMNASIUM", "GYM",
      "PLAYGROUND", "DORMITORY", "DORM", "BOOKSTORE", "ARCHIVE", "MUSEUM",
    ],
  },
  civic: {
    label: "Civic / institutional",
    tokens: [
      "COURTHOUSE", "COURT", "PRISON", "JAIL", "PRECINCT", "MUSEUM",
      "THEATER", "THEATRE", "CINEMA", "OPERA", "GALLERY", "EMBASSY",
      "CONSULATE", "CAPITOL", "PARLIAMENT", "SENATE", "CITY", "TOWN",
      "VILLAGE", "HALL", "STATION", "FIREHOUSE", "POST", "OFFICE",
      "BANK", "MINT", "TREASURY", "CUSTOMS", "ORPHANAGE", "SHELTER",
      "ASYLUM", "PENITENTIARY", "FORT", "FORTRESS", "BARRACKS", "BASE",
      "CAMP", "HEADQUARTERS",
    ],
  },
  sacred: {
    label: "Sacred / memorial",
    tokens: [
      "CHURCH", "CATHEDRAL", "CHAPEL", "TEMPLE", "MOSQUE", "SYNAGOGUE",
      "MONASTERY", "CONVENT", "SHRINE", "CEMETERY", "GRAVEYARD", "MISSION",
      "ABBEY", "SANCTUARY", "ALTAR", "CRYPT", "MAUSOLEUM", "MEMORIAL",
      "PARISH", "RECTORY", "HERMITAGE", "PAGODA", "STUPA", "MINARET",
    ],
  },
  transit: {
    label: "Transit / thoroughfare",
    tokens: [
      "STATION", "AIRPORT", "PLATFORM", "TERMINAL", "DEPOT", "DOCK",
      "DOCKS", "PIER", "HARBOR", "HARBOUR", "PORT", "MARINA",
      "BRIDGE", "TUNNEL", "ROAD", "STREET", "AVENUE", "BOULEVARD",
      "ALLEY", "LANE", "HIGHWAY", "FREEWAY", "INTERSECTION", "CROSSROADS",
      "SIDEWALK", "PAVEMENT", "RUNWAY", "HANGAR", "LIGHTHOUSE", "FERRY",
      "WHARF", "QUAY", "BOARDWALK", "PROMENADE", "ESPLANADE", "CAUSEWAY",
      "OVERPASS", "UNDERPASS", "CROSSING", "TRACKS", "RAILWAY", "SUBWAY",
      "METRO", "BUS", "STOP", "PARKING", "LOT", "DRIVEWAY",
      "PATH", "TRAIL", "WALKWAY", "FOOTPATH", "STAIRS", "ESCALATOR",
      "ELEVATOR", "LIFT", "CORRIDOR", "HALLWAY",
    ],
  },
  vehicle: {
    label: "Vehicle / vessel",
    tokens: [
      "CAR", "TRUCK", "TRAIN", "BOAT", "SHIP", "PLANE",
      "AIRPLANE", "HELICOPTER", "BUS", "TAXI", "AMBULANCE", "CARRIAGE",
      "WAGON", "SUBMARINE", "YACHT", "FERRY", "TRAM", "CAB",
      "COCKPIT", "BRIDGE", "DECK", "CABIN", "COMPARTMENT", "CARGO",
      "HOLD", "ENGINE", "WHEELHOUSE", "GALLEY", "BERTH", "TRAWLER",
      "SAILBOAT", "CANOE", "RAFT", "BALLOON", "ZEPPELIN", "ROCKET",
      "SPACECRAFT", "STATION", "TRAILER", "RV", "VAN", "JEEP",
    ],
  },
  natural: {
    label: "Natural / landscape",
    tokens: [
      "FOREST", "WOODS", "JUNGLE", "DESERT", "MOUNTAIN", "VALLEY",
      "CANYON", "CLIFF", "CAVE", "BEACH", "SHORE", "COAST",
      "ISLAND", "LAKE", "RIVER", "STREAM", "WATERFALL", "OCEAN",
      "SEA", "FIELD", "MEADOW", "PRAIRIE", "SWAMP", "MARSH",
      "GLACIER", "VOLCANO", "PLAIN", "HILL", "RIDGE", "GROVE",
      "GARDEN", "PARK", "ORCHARD", "VINEYARD", "POND", "POOL",
      "BAY", "COVE", "LAGOON", "REEF", "DUNE", "OASIS",
      "TUNDRA", "STEPPE", "SAVANNA", "RAINFOREST", "WETLAND", "ESTUARY",
      "DELTA", "GORGE", "RAVINE", "CRATER", "PEAK", "SUMMIT",
      "FOOTHILLS", "HIGHLANDS", "LOWLANDS", "WILDERNESS", "CLEARING", "THICKET",
      "HOLLOW", "BLUFF", "MESA", "PLATEAU", "BASIN",
    ],
  },
  industrial: {
    label: "Industrial",
    tokens: [
      "FACTORY", "WAREHOUSE", "PLANT", "REFINERY", "MINE", "QUARRY",
      "DOCKYARD", "SHIPYARD", "MILL", "FOUNDRY", "BREWERY", "POWER",
      "DAM", "SILO", "TOWER", "SMELTER", "TANNERY", "CANNERY",
      "DISTILLERY", "DEPOT", "YARD", "WORKS", "FORGE", "KILN",
      "GREENHOUSE", "BARN", "STABLE", "CORRAL", "PADDOCK", "SLAUGHTERHOUSE",
      "ABATTOIR", "RAILYARD", "JUNKYARD", "SCRAPYARD", "LANDFILL", "SEWER",
      "PUMP", "WELL", "RIG",
    ],
  },
  recreation: {
    label: "Recreation / performance",
    tokens: [
      "PARK", "STADIUM", "ARENA", "THEATER", "THEATRE", "CINEMA",
      "GYM", "GYMNASIUM", "POOL", "CASINO", "CLUB", "BALLROOM",
      "FAIRGROUND", "CARNIVAL", "CIRCUS", "ZOO", "AQUARIUM", "PLAYGROUND",
      "RINK", "COURT", "COURSE", "BEACH", "PIER", "BOARDWALK",
      "AMUSEMENT", "ARCADE", "BOWLING", "BILLIARD", "DANCE", "STAGE",
      "BACKSTAGE", "AUDITORIUM", "CONCERT", "RACETRACK", "TRACK", "FIELD",
      "DIAMOND", "COURTYARD",
    ],
  },
  threshold: {
    label: "Threshold / in-between",
    tokens: [
      "DOORWAY", "DOOR", "GATE", "THRESHOLD", "ENTRANCE", "EXIT",
      "STAIRWELL", "HALLWAY", "CORRIDOR", "PORCH", "BALCONY", "BRIDGE",
      "TUNNEL", "WINDOW", "ROOFTOP", "ROOF", "BASEMENT", "ATTIC",
      "LANDING", "FOYER", "VESTIBULE", "ARCHWAY", "PASSAGE", "PASSAGEWAY",
      "ALLEY", "STAIRS", "STAIRCASE", "ESCALATOR", "ELEVATOR", "LIFT",
      "DECK", "TERRACE", "PIER", "DOCK", "SHORE", "BORDER",
      "BOUNDARY", "FENCE", "WALL", "EDGE",
    ],
  },
};

const PLACE_TYPE_BY_TOKEN = new Map<string, ScreenplayLocationPlaceType[]>();
for (const type of SCREENPLAY_LOCATION_PLACE_TYPES) {
  for (const token of SCREENPLAY_LOCATION_PLACE_TYPE_DEFS[type].tokens) {
    const list = PLACE_TYPE_BY_TOKEN.get(token) ?? [];
    if (!list.includes(type)) list.push(type);
    PLACE_TYPE_BY_TOKEN.set(token, list);
  }
}

/** Modifier adjectives read as qualifying a generic name. */
export const SCREENPLAY_LOCATION_MODIFIERS: readonly string[] = [
  "OLD", "NEW", "ANCIENT", "ABANDONED", "RUINED", "DERELICT",
  "EMPTY", "VACANT", "DARK", "BRIGHT", "SMALL", "LARGE", "BIG",
  "LITTLE", "TINY", "HUGE", "GRAND", "MODEST", "HUMBLE", "FANCY",
  "SHABBY", "DILAPIDATED", "CRUMBLING", "BURNED", "BURNT", "FLOODED",
  "FROZEN", "HIDDEN", "SECRET", "FORGOTTEN", "LOST", "LONELY",
  "REMOTE", "DISTANT", "NEARBY", "FAR", "HIGH", "LOW", "DEEP",
  "SHALLOW", "NARROW", "WIDE", "LONG", "SHORT", "TALL",
  "RED", "BLUE", "GREEN", "WHITE", "BLACK", "YELLOW", "GOLDEN",
  "SILVER", "GREY", "GRAY", "BROWN", "PINK", "PURPLE", "ORANGE",
  "CREAKY", "DUSTY", "MUSTY", "COZY", "COSY", "COLD", "WARM",
  "HOT", "DAMP", "DRY", "WET", "QUIET", "NOISY", "BUSY", "SLEEPY",
  "HAUNTED", "CURSED", "HOLY", "SACRED", "ROYAL", "IMPERIAL",
  "PUBLIC", "PRIVATE", "MAIN", "CENTRAL", "GREAT", "LESSER",
  "UPPER", "LOWER", "INNER", "OUTER", "FRONT", "BACK", "REAR",
  "SIDE", "TOP", "BOTTOM", "MIDDLE", "FIRST", "LAST", "ONLY",
  "OTHER", "SAME", "FORMER", "FUTURE", "TEMPORARY", "PERMANENT",
];

const MODIFIER_SET = new Set(SCREENPLAY_LOCATION_MODIFIERS);

/** Compass / positional tokens. */
export const SCREENPLAY_LOCATION_DIRECTIONALS: readonly string[] = [
  "NORTH", "SOUTH", "EAST", "WEST", "NORTHERN", "SOUTHERN",
  "EASTERN", "WESTERN", "NORTHEAST", "NORTHWEST", "SOUTHEAST",
  "SOUTHWEST", "UPTOWN", "DOWNTOWN", "UPRIVER", "DOWNRIVER",
  "UPHILL", "DOWNHILL", "UPSTAIRS", "DOWNSTAIRS", "ABOVE",
  "BELOW", "BEYOND", "ACROSS", "BEHIND", "BESIDE", "NEAR",
  "OUTSIDE", "INSIDE", "UNDERGROUND", "OVERHEAD", "ROOFTOP",
];

const DIRECTIONAL_SET = new Set(SCREENPLAY_LOCATION_DIRECTIONALS);

const ARTICLES = new Set(["THE", "A", "AN"]);
const CONNECTORS = new Set([
  "OF", "AND", "DE", "LA", "LE", "EL", "LOS", "LAS", "DU", "DES",
  "VON", "VAN", "DER", "DEN", "TEN", "AT", "ON", "IN", "BY",
]);
const ORDINALS = new Set([
  "FIRST", "SECOND", "THIRD", "FOURTH", "FIFTH", "SIXTH", "SEVENTH",
  "EIGHTH", "NINTH", "TENTH", "ELEVENTH", "TWELFTH",
]);

// ---------------------------------------------------------------------------
// Name analysis
// ---------------------------------------------------------------------------

/** How specific a place-name reads, as a surface shape of the words.
 *  Precedence when several apply: possessive, then named, then
 *  numbered, then qualified-generic, then generic; the individual
 *  flags on the analysis still record every feature present. */
export type ScreenplayLocationSpecificity =
  | "unnamed"
  | "generic"
  | "qualified-generic"
  | "numbered"
  | "named"
  | "possessive";

export const SCREENPLAY_LOCATION_SPECIFICITIES: readonly
  ScreenplayLocationSpecificity[] = [
    "unnamed", "generic", "qualified-generic", "numbered", "named",
    "possessive",
  ];

export interface ScreenplayLocationNameAnalysis {
  /** Name as supplied, trimmed. */
  name: string;
  /** Normalised grouping key (see normalizeScreenplayLocationKey). */
  key: string;
  /** Uppercase word/number tokens, possessive "'S" kept attached. */
  tokens: string[];
  wordCount: number;
  /** Leading article as written ("THE"), or null. */
  article: string | null;
  /** Possessive owner token without "'S" ("MARA" in MARA'S HOUSE). */
  possessiveOwner: string | null;
  /** Number tokens as written ("204", "5TH", "THIRD"). */
  numbers: string[];
  /** Modifier adjectives present, in name order. */
  modifiers: string[];
  /** Compass / positional tokens present, in name order. */
  directionals: string[];
  /** Place-type categories matched anywhere in the name, in
   *  taxonomy order. */
  placeTypes: ScreenplayLocationPlaceType[];
  /** Last token that is a place-type word — the head noun — or null
   *  when the name carries no place-type word ("SOMEWHERE ELSE"). */
  headToken: string | null;
  /** Categories of the head token, in taxonomy order. */
  headTypes: ScreenplayLocationPlaceType[];
  /** Tokens that read as a proper name: not article, connector,
   *  modifier, directional, number, possessive, or place-type word. */
  nameTokens: string[];
  specificity: ScreenplayLocationSpecificity;
}

/**
 * Normalised grouping key for a place-name: case folded, curly
 * apostrophes straightened then removed with other punctuation, a
 * leading article dropped, whitespace collapsed. "THE HARBOR",
 * "Harbor", and "HARBOR." share a key; "HARBOR" and "HARBOR PIER"
 * do not — subset resemblance is reported, not merged.
 */
export function normalizeScreenplayLocationKey(name: string): string {
  const tokens = name
    .replace(/[‘’]/g, "'")
    .toUpperCase()
    .match(/[A-Z0-9]+(?:'[A-Z]+)?/g) ?? [];
  const first = tokens[0];
  const kept = tokens.length > 1 && first !== undefined &&
      ARTICLES.has(first)
    ? tokens.slice(1)
    : tokens;
  return kept.map((token) => token.replace(/'/g, "")).join(" ");
}

function isNumberToken(token: string): boolean {
  return /\d/.test(token) || ORDINALS.has(token);
}

/** Analyse one place-name as written. Pure surface reading. */
export function classifyScreenplayLocationName(
  name: string,
): ScreenplayLocationNameAnalysis {
  const trimmed = name.trim().replace(/\s+/g, " ");
  const tokens = trimmed
    .replace(/[‘’]/g, "'")
    .toUpperCase()
    .match(/[A-Z0-9]+(?:'[A-Z]+)?/g) ?? [];
  const firstToken = tokens[0];
  const article = firstToken !== undefined && ARTICLES.has(firstToken)
    ? firstToken
    : null;
  let possessiveOwner: string | null = null;
  const numbers: string[] = [];
  const modifiers: string[] = [];
  const directionals: string[] = [];
  const nameTokens: string[] = [];
  const placeTypeSet = new Set<ScreenplayLocationPlaceType>();
  let headToken: string | null = null;
  tokens.forEach((token, index) => {
    if (index === 0 && article !== null) return;
    if (token.endsWith("'S") && token.length > 2) {
      if (possessiveOwner === null) {
        possessiveOwner = token.slice(0, -2);
      }
      return;
    }
    if (token.endsWith("S'") && token.length > 2) {
      if (possessiveOwner === null) {
        possessiveOwner = token.slice(0, -1);
      }
      return;
    }
    if (isNumberToken(token)) {
      numbers.push(token);
      return;
    }
    const types = PLACE_TYPE_BY_TOKEN.get(token);
    if (types) {
      for (const type of types) placeTypeSet.add(type);
      headToken = token;
      return;
    }
    if (MODIFIER_SET.has(token)) {
      modifiers.push(token);
      return;
    }
    if (DIRECTIONAL_SET.has(token)) {
      directionals.push(token);
      return;
    }
    if (CONNECTORS.has(token)) return;
    nameTokens.push(token);
  });
  const placeTypes = SCREENPLAY_LOCATION_PLACE_TYPES
    .filter((type) => placeTypeSet.has(type));
  const head = headToken;
  const headTypes = head === null
    ? []
    : SCREENPLAY_LOCATION_PLACE_TYPES.filter(
      (type) => (PLACE_TYPE_BY_TOKEN.get(head) ?? []).includes(type),
    );
  const specificity: ScreenplayLocationSpecificity =
    tokens.length === 0 || (tokens.length === 1 && article !== null)
      ? "unnamed"
      : possessiveOwner !== null
        ? "possessive"
        : nameTokens.length > 0
          ? "named"
          : numbers.length > 0
            ? "numbered"
            : modifiers.length > 0 || directionals.length > 0
              ? "qualified-generic"
              : "generic";
  return {
    name: trimmed,
    key: normalizeScreenplayLocationKey(trimmed),
    tokens,
    wordCount: tokens.length,
    article,
    possessiveOwner,
    numbers,
    modifiers,
    directionals,
    placeTypes,
    headToken,
    headTypes,
    nameTokens,
    specificity,
  };
}

/** Place-type categories a name's words point at, taxonomy order. */
export function screenplayLocationPlaceTypes(
  name: string,
): ScreenplayLocationPlaceType[] {
  return classifyScreenplayLocationName(name).placeTypes;
}

// ---------------------------------------------------------------------------
// Sensory / environment lexicon (action text)
// ---------------------------------------------------------------------------

/** Environment word families counted in a scene's action lines.
 *  Surface words only: "dark" in action is a light word whether it
 *  describes the room or a mood. */
export const SCREENPLAY_LOCATION_SENSORY_CATEGORIES = [
  "weather",
  "light",
  "sound",
  "smell-taste",
  "temperature-touch",
  "material",
  "vegetation",
  "water",
  "decay",
  "crowd",
] as const;

export type ScreenplayLocationSensoryCategory =
  (typeof SCREENPLAY_LOCATION_SENSORY_CATEGORIES)[number];

export interface ScreenplayLocationSensoryDef {
  label: string;
  /** Lowercase word forms counted for this family. */
  words: readonly string[];
}

export const SCREENPLAY_LOCATION_SENSORY_DEFS: Record<
  ScreenplayLocationSensoryCategory,
  ScreenplayLocationSensoryDef
> = {
  weather: {
    label: "Weather",
    words: [
      "rain", "rains", "raining", "rainy", "snow", "snows",
      "snowing", "snowy", "wind", "winds", "windy", "storm",
      "storms", "stormy", "thunder", "lightning", "fog", "foggy",
      "mist", "misty", "hail", "frost", "frosty", "ice",
      "icy", "downpour", "drizzle", "drizzling", "gale", "hurricane",
      "blizzard", "overcast", "clouds", "cloudy", "sunshine", "sunny",
      "breeze", "breezy", "gust", "gusts", "sleet", "dew",
      "humid", "humidity", "heatwave", "drought",
    ],
  },
  light: {
    label: "Light & dark",
    words: [
      "dark", "darkness", "shadow", "shadows", "shadowy", "sunlight",
      "moonlight", "starlight", "glow", "glows", "glowing", "gleam",
      "gleams", "gleaming", "flicker", "flickers", "flickering", "candle",
      "candles", "candlelight", "lamp", "lamps", "neon", "dim",
      "dimly", "bright", "brightly", "brightness", "lit", "unlit",
      "blackout", "gloom", "gloomy", "dusk", "dawn", "twilight",
      "sunset", "sunrise", "daylight", "nightfall", "beam", "beams",
      "shaft", "glare", "glaring", "shimmer", "shimmering", "sparkle",
      "sparkling", "flash", "flashes", "flashing", "lantern", "lanterns",
      "torch", "torches", "firelight", "ember", "embers", "flame",
      "flames",
    ],
  },
  sound: {
    label: "Sound",
    words: [
      "silence", "silent", "silently", "echo", "echoes", "echoing",
      "creak", "creaks", "creaking", "hum", "hums", "humming",
      "buzz", "buzzes", "buzzing", "drip", "drips", "dripping",
      "splash", "splashes", "splashing", "thunder", "rumble", "rumbles",
      "rumbling", "clang", "clangs", "clanging", "bell", "bells",
      "chime", "chimes", "whistle", "whistles", "whistling", "hiss",
      "hisses", "hissing", "roar", "roars", "roaring", "murmur",
      "murmurs", "murmuring", "whisper", "whispers", "whispering", "shout",
      "shouts", "shouting", "scream", "screams", "screaming", "cry",
      "cries", "crying", "laughter", "music", "song", "songs",
      "singing", "drum", "drums", "drumming", "tick", "ticks",
      "ticking", "knock", "knocks", "knocking", "bang", "bangs",
      "banging", "crash", "crashes", "crashing", "rustle", "rustles",
      "rustling", "sizzle", "sizzling", "crackle", "crackles", "crackling",
      "quiet", "quietly", "loud", "loudly", "noise", "noises",
      "noisy", "sound", "sounds", "siren", "sirens", "horn",
      "horns", "alarm", "alarms", "clatter", "clattering", "thud",
      "thuds", "groan", "groans", "groaning", "squeak", "squeaks",
      "squeaking", "rattle", "rattles", "rattling",
    ],
  },
  "smell-taste": {
    label: "Smell & taste",
    words: [
      "smell", "smells", "smelled", "smelling", "scent", "scents",
      "scented", "stench", "aroma", "aromas", "odor", "odour",
      "fragrance", "fragrant", "perfume", "smoke", "smoky", "smoking",
      "salt", "salty", "sweet", "sour", "bitter", "spicy",
      "musty", "dusty", "rotten", "stale", "fresh", "acrid",
      "pungent", "rank", "reek", "reeks", "reeking", "whiff",
      "taste", "tastes", "tasting", "flavor", "flavour",
    ],
  },
  "temperature-touch": {
    label: "Temperature & touch",
    words: [
      "cold", "colder", "freezing", "frozen", "chilly", "chill",
      "hot", "hotter", "warm", "warmth", "warming", "cool",
      "cooling", "damp", "dampness", "wet", "soaked", "soaking",
      "dry", "dried", "rough", "smooth", "sticky", "slick",
      "slippery", "sharp", "soft", "hard", "heavy", "light",
      "gritty", "sandy", "muddy", "mud", "sweat", "sweating",
      "shiver", "shivers", "shivering", "trembling", "numb", "burning",
      "scalding", "steaming", "steam", "sweaty", "clammy", "prickly",
      "itchy", "tender", "sore",
    ],
  },
  material: {
    label: "Material & texture",
    words: [
      "wooden", "wood", "stone", "brick", "bricks", "marble",
      "glass", "iron", "steel", "leather", "paper", "cloth",
      "fabric", "silk", "velvet", "cotton", "wool", "linen",
      "ceramic", "porcelain", "clay", "concrete", "asphalt", "gravel",
      "sand", "dust", "dirt", "soil", "brass", "copper",
      "bronze", "silver", "golden", "gold", "crystal", "ivory",
      "bone", "horn", "feather", "feathers", "fur", "hide",
      "canvas", "tarp", "plastic", "rubber", "wax", "tar",
      "rust", "rusty", "rusted", "peeling", "cracked", "splintered",
    ],
  },
  vegetation: {
    label: "Vegetation",
    words: [
      "trees", "tree", "leaves", "leaf", "grass", "grassy",
      "flowers", "flower", "vines", "vine", "moss", "mossy",
      "weeds", "weed", "pine", "pines", "oak", "oaks",
      "willow", "willows", "bush", "bushes", "hedge", "hedges",
      "garden", "gardens", "forest", "forests", "woods", "jungle",
      "ferns", "fern", "ivy", "brambles", "thorns", "thorn",
      "roots", "root", "branches", "branch", "twigs", "twig",
      "petals", "petal", "blossom", "blossoms", "bloom", "blooms",
      "blooming", "hay", "straw", "wheat", "corn", "crop",
      "crops", "orchard", "vineyard", "meadow", "meadows", "field",
      "fields",
    ],
  },
  water: {
    label: "Water",
    words: [
      "water", "waters", "wave", "waves", "tide", "tides",
      "surf", "puddle", "puddles", "stream", "streams", "river",
      "rivers", "lake", "lakes", "ocean", "oceans", "sea",
      "seas", "rain", "rains", "raining", "flood", "floods",
      "flooded", "flooding", "shore", "shores", "beach", "beaches",
      "coast", "harbor", "harbour", "dock", "docks", "pier",
      "boat", "boats", "ship", "ships", "sail", "sails",
      "sailing", "anchor", "anchors", "foam", "foamy", "spray",
      "mist", "dew", "ice", "icy", "frost", "snow",
      "current", "currents", "rapids", "falls", "waterfall", "pond",
      "ponds", "pool", "pools", "well", "wells", "fountain",
      "fountains", "drip", "drips", "splash", "splashes", "soaked",
      "wet", "damp",
    ],
  },
  decay: {
    label: "Decay & condition",
    words: [
      "broken", "cracked", "cracking", "peeling", "peeled", "rusted",
      "rusty", "rust", "rotten", "rotting", "dusty", "dust",
      "abandoned", "ruined", "ruins", "crumbling", "crumbled", "stained",
      "stains", "torn", "tattered", "worn", "weathered", "faded",
      "fading", "chipped", "dented", "scratched", "scarred", "burned",
      "burnt", "charred", "collapsed", "collapsing", "sagging", "leaning",
      "tilted", "shattered", "splintered", "mold", "mould", "moldy",
      "mildew", "cobweb", "cobwebs", "grime", "grimy", "filth",
      "filthy", "litter", "debris", "rubble", "wreck", "wreckage",
      "derelict", "dilapidated", "neglected", "overgrown", "boarded", "graffiti",
    ],
  },
  crowd: {
    label: "Crowd & emptiness",
    words: [
      "crowd", "crowds", "crowded", "bustling", "bustle", "empty",
      "emptiness", "deserted", "vacant", "abandoned", "alone", "lonely",
      "solitary", "busy", "lively", "thriving", "packed", "swarming",
      "teeming", "queue", "queues", "line", "lines", "traffic",
      "passersby", "strangers", "faces", "people", "everyone", "nobody",
      "someone", "anyone", "figures", "figure", "silhouette", "silhouettes",
      "shadows",
    ],
  },
};

export type ScreenplayLocationSensoryCounts = Record<
  ScreenplayLocationSensoryCategory,
  number
>;

function emptySensoryCounts(): ScreenplayLocationSensoryCounts {
  return Object.fromEntries(
    SCREENPLAY_LOCATION_SENSORY_CATEGORIES.map((category) => [category, 0]),
  ) as ScreenplayLocationSensoryCounts;
}

const SENSORY_BY_WORD = new Map<
  string,
  ScreenplayLocationSensoryCategory[]
>();
for (const category of SCREENPLAY_LOCATION_SENSORY_CATEGORIES) {
  for (const word of SCREENPLAY_LOCATION_SENSORY_DEFS[category].words) {
    const list = SENSORY_BY_WORD.get(word) ?? [];
    if (!list.includes(category)) list.push(category);
    SENSORY_BY_WORD.set(word, list);
  }
}

/** Sensory word counts in one text (action lines, by design). A word
 *  in two families counts for both ("rain" is weather and water). */
export function screenplayLocationSensoryCounts(
  text: string,
): ScreenplayLocationSensoryCounts {
  const counts = emptySensoryCounts();
  for (const token of wordTokens(text)) {
    const categories = SENSORY_BY_WORD.get(token);
    if (!categories) continue;
    for (const category of categories) counts[category] += 1;
  }
  return counts;
}

function sensoryTotal(counts: ScreenplayLocationSensoryCounts): number {
  return SCREENPLAY_LOCATION_SENSORY_CATEGORIES
    .reduce((sum, category) => sum + counts[category], 0);
}

// ---------------------------------------------------------------------------
// Scene visits
// ---------------------------------------------------------------------------

export interface ScreenplayLocationVisit {
  /** 1-based scene index. */
  sceneIndex: number;
  /** Explicit #number# when present, else the position as string. */
  sceneNumber: string;
  heading: string;
  /** Index into script.elements of the scene heading. */
  elementIndex: number;
  interiorExterior: DetailedSceneHeading["interiorExterior"];
  /** Base location display name (most frequent raw form), or null
   *  when the heading names no location. */
  location: string | null;
  /** Normalised base-location key, or null when unnamed. */
  locationKey: string | null;
  /** Base location as written in this heading, or null. */
  locationAsWritten: string | null;
  /** Sublocation segments joined ("KITCHEN", "UPPER - DECK"), or null. */
  sublocation: string | null;
  /** Full place path as written ("MARA'S HOUSE - KITCHEN"), or null. */
  path: string | null;
  /** Location + sublocation segment count (1 = base only, 0 = unnamed). */
  pathDepth: number;
  timeOfDay: string | null;
  dayNight: "DAY" | "NIGHT" | null;
  qualifiers: string[];
  /** First scene at this base location. */
  isFirstVisit: boolean;
  /** Not the first visit, and the previous scene was elsewhere
   *  (or unnamed): the script left and came back. */
  isReturn: boolean;
  /** Previous scene was at the same base location. */
  isConsecutiveStay: boolean;
  /** Scenes since the previous visit here (0 when consecutive),
   *  or null on the first visit. */
  gapScenes: number | null;
  elements: number;
  actionBlocks: number;
  actionWords: number;
  spokenWords: number;
  dialogueWords: number;
  lyricsWords: number;
  /** Action words over action + spoken words in the scene. */
  actionWordShare: number;
  /** Words in the scene's first action block (0 when none): the
   *  description the arrival opens with. */
  openingActionWords: number;
  /** Cued speakers in first-cue order. */
  speakers: string[];
  sensory: ScreenplayLocationSensoryCounts;
  sensoryTotal: number;
}

interface SceneScan {
  elements: number;
  actionBlocks: number;
  actionWords: number;
  dialogueWords: number;
  lyricsWords: number;
  openingActionWords: number;
  speakers: string[];
  sensory: ScreenplayLocationSensoryCounts;
}

function scanScene(
  script: ScreenplayScript,
  start: number,
  endExclusive: number,
): SceneScan {
  const scan: SceneScan = {
    elements: endExclusive - start,
    actionBlocks: 0,
    actionWords: 0,
    dialogueWords: 0,
    lyricsWords: 0,
    openingActionWords: 0,
    speakers: [],
    sensory: emptySensoryCounts(),
  };
  const seenSpeakers = new Set<string>();
  let sawAction = false;
  for (let i = start; i < endExclusive; i += 1) {
    const element = script.elements[i];
    if (element.type === "action") {
      const words = countWords(element.text);
      scan.actionBlocks += 1;
      scan.actionWords += words;
      if (!sawAction) {
        scan.openingActionWords = words;
        sawAction = true;
      }
      const counts = screenplayLocationSensoryCounts(element.text);
      for (const category of SCREENPLAY_LOCATION_SENSORY_CATEGORIES) {
        scan.sensory[category] += counts[category];
      }
    } else if (element.type === "dialogue") {
      scan.dialogueWords += countWords(element.text);
    } else if (element.type === "lyrics") {
      scan.lyricsWords += countWords(element.text);
    } else if (element.type === "character") {
      const display = element.text.trim().replace(/\s+/g, " ");
      const key = display.toUpperCase();
      if (display !== "" && !seenSpeakers.has(key)) {
        seenSpeakers.add(key);
        scan.speakers.push(display);
      }
    }
  }
  return scan;
}

interface HeadingRow {
  elementIndex: number;
  detailed: DetailedSceneHeading;
  sceneNumber: string;
}

function headingRows(script: ScreenplayScript): HeadingRow[] {
  const rows: HeadingRow[] = [];
  script.elements.forEach((element, elementIndex) => {
    if (element.type !== "scene_heading") return;
    rows.push({
      elementIndex,
      detailed: parseSceneHeadingDetailed(element.text, {
        sceneNumber: element.sceneNumber ?? null,
      }),
      sceneNumber: element.sceneNumber ?? String(rows.length + 1),
    });
  });
  return rows;
}

/** Most frequent raw form per key; ties keep the first form seen. */
function displayNames(rows: readonly HeadingRow[]): Map<string, string> {
  const forms = new Map<string, Map<string, number>>();
  for (const row of rows) {
    if (row.detailed.location === "") continue;
    const key = normalizeScreenplayLocationKey(row.detailed.location);
    const counts = forms.get(key) ?? new Map<string, number>();
    counts.set(
      row.detailed.location,
      (counts.get(row.detailed.location) ?? 0) + 1,
    );
    forms.set(key, counts);
  }
  const display = new Map<string, string>();
  for (const [key, counts] of forms) {
    let best = "";
    let bestCount = -1;
    for (const [form, count] of counts) {
      if (count > bestCount) {
        best = form;
        bestCount = count;
      }
    }
    display.set(key, best);
  }
  return display;
}

function buildVisits(
  script: ScreenplayScript,
  resolved: ResolvedOptions,
): ScreenplayLocationVisit[] {
  const rows = headingRows(script);
  const display = displayNames(rows);
  const lastVisitScene = new Map<string, number>();
  let previousKey: string | null = null;
  return rows.map((row, position) => {
    const sceneIndex = position + 1;
    const end = rows[position + 1]?.elementIndex ?? script.elements.length;
    const scan = scanScene(script, row.elementIndex + 1, end);
    const written = row.detailed.location === ""
      ? null
      : row.detailed.location;
    const key = written === null
      ? null
      : normalizeScreenplayLocationKey(written);
    const previousVisit = key === null
      ? undefined
      : lastVisitScene.get(key);
    const isFirstVisit = key !== null && previousVisit === undefined;
    const isConsecutiveStay = key !== null && previousKey === key;
    const spokenWords = scan.dialogueWords +
      (resolved.includeLyrics ? scan.lyricsWords : 0);
    const visit: ScreenplayLocationVisit = {
      sceneIndex,
      sceneNumber: row.sceneNumber,
      heading: row.detailed.raw,
      elementIndex: row.elementIndex,
      interiorExterior: row.detailed.interiorExterior,
      location: key === null ? null : display.get(key) ?? written,
      locationKey: key,
      locationAsWritten: written,
      sublocation: row.detailed.sublocation,
      path: written === null
        ? null
        : row.detailed.sublocation
          ? `${written} - ${row.detailed.sublocation}`
          : written,
      pathDepth: written === null ? 0 : row.detailed.locationParts.length,
      timeOfDay: row.detailed.timeOfDay,
      dayNight: row.detailed.dayNight,
      qualifiers: row.detailed.qualifiers,
      isFirstVisit,
      isReturn: key !== null && !isFirstVisit && !isConsecutiveStay,
      isConsecutiveStay,
      gapScenes: previousVisit === undefined
        ? null
        : sceneIndex - previousVisit - 1,
      elements: scan.elements + 1,
      actionBlocks: scan.actionBlocks,
      actionWords: scan.actionWords,
      spokenWords,
      dialogueWords: scan.dialogueWords,
      lyricsWords: scan.lyricsWords,
      actionWordShare: share(
        scan.actionWords, scan.actionWords + spokenWords),
      openingActionWords: scan.openingActionWords,
      speakers: scan.speakers,
      sensory: scan.sensory,
      sensoryTotal: sensoryTotal(scan.sensory),
    };
    if (key !== null) lastVisitScene.set(key, sceneIndex);
    previousKey = key;
    return visit;
  });
}

/** One row per scene: where it is set and what the arrival carries. */
export function extractScreenplayLocationVisits(
  script: ScreenplayScript,
  options: ScreenplayLocationDepthOptions = {},
): ScreenplayLocationVisit[] {
  return buildVisits(script, resolveOptions(options));
}

// ---------------------------------------------------------------------------
// Report shapes
// ---------------------------------------------------------------------------

export interface ScreenplayLocationSublocation {
  /** Sublocation as written (segments joined), display form. */
  sublocation: string;
  /** Normalised sublocation key. */
  key: string;
  sceneCount: number;
  sceneIndexes: number[];
  analysis: ScreenplayLocationNameAnalysis;
}

export type ScreenplayLocationMentionChannel =
  | "action"
  | "dialogue"
  | "lyrics"
  | "centered";

export interface ScreenplayLocationMention {
  /** Scene the mention occurs in, or null for the prelude. */
  sceneIndex: number | null;
  /** Base location of that scene (display), or null when the scene
   *  is unnamed or the mention is in the prelude. */
  atLocation: string | null;
  elementIndex: number;
  channel: ScreenplayLocationMentionChannel;
  /** Matched surface text, as written. */
  evidence: string;
  start: number;
  end: number;
  /** Where the mention falls relative to this place's visits. */
  relation:
    | "before-first-visit"
    | "at-location"
    | "away"
    | "after-last-visit";
}

export interface ScreenplayLocationMentionSummary {
  /** Whether mentions were tracked for this name (see header). */
  tracked: boolean;
  /** Why not, when untracked; null when tracked. */
  untrackedReason: string | null;
  total: number;
  byChannel: Record<ScreenplayLocationMentionChannel, number>;
  beforeFirstVisit: number;
  atLocation: number;
  away: number;
  afterLastVisit: number;
  /** Scenes mentioning the name (prelude excluded), ascending. */
  scenesMentioning: number[];
  mentions: ScreenplayLocationMention[];
}

export interface ScreenplayLocationProfile {
  /** Display name: most frequent raw form, ties by first appearance. */
  location: string;
  key: string;
  /** Every raw form grouped under this key, with scene counts. */
  variants: Array<{ form: string; scenes: number }>;
  analysis: ScreenplayLocationNameAnalysis;
  sceneCount: number;
  /** sceneCount / total scenes. */
  sceneShare: number;
  sceneIndexes: number[];
  firstScene: number;
  lastScene: number;
  /** Scenes from first to last visit inclusive. */
  spanScenes: number;
  /** Returns after leaving (visits that are neither first nor a
   *  consecutive stay). */
  returns: number;
  consecutiveStays: number;
  /** Scenes between successive visits here. */
  gaps: number[];
  longestGapScenes: number | null;
  /** Script third (1..3, by scene position) of the first visit. */
  introducedThird: 1 | 2 | 3;
  singleUse: boolean;
  sublocations: ScreenplayLocationSublocation[];
  /** Scenes here with no sublocation segment. */
  scenesWithoutSublocation: number;
  /** Distinct full paths (base + sublocation) under this place. */
  pathCount: number;
  deepestPathDepth: number;
  interiorScenes: number;
  exteriorScenes: number;
  intExtScenes: number;
  establishingScenes: number;
  noPrefixScenes: number;
  dayScenes: number;
  nightScenes: number;
  unspecifiedDayNightScenes: number;
  timesOfDay: Array<{ value: string; count: number; share: number }>;
  /** Cued speakers union across visits, first-cue order. */
  speakers: string[];
  /** Possessive owner is a cued speaker somewhere in the script. */
  ownerIsSpeaker: boolean;
  actionBlocks: number;
  actionWords: number;
  spokenWords: number;
  /** Action words in the first visit's scene. */
  firstVisitActionWords: number;
  /** Opening action-block words on the first visit. */
  firstVisitOpeningWords: number;
  /** Mean action words over visits after the first; null if none. */
  meanLaterVisitActionWords: number | null;
  meanActionWordsPerVisit: number | null;
  sensory: ScreenplayLocationSensoryCounts;
  sensoryTotal: number;
  /** Sensory families present here, most counted first (ties in
   *  taxonomy order): the place's written signature. */
  sensorySignature: Array<{
    category: ScreenplayLocationSensoryCategory;
    label: string;
    count: number;
    shareOfPlaceSensory: number;
  }>;
  mentions: ScreenplayLocationMentionSummary;
}

export type ScreenplayLocationSimilarReason =
  | "subset"
  | "shared-head"
  | "shared-owner"
  | "edit-distance";

export interface ScreenplayLocationSimilarPair {
  locations: [string, string];
  keys: [string, string];
  reasons: ScreenplayLocationSimilarReason[];
  /** Levenshtein distance between the keys (spaces removed). */
  editDistance: number;
  sceneCounts: [number, number];
}

export interface ScreenplayLocationPlaceTypeTotal {
  type: ScreenplayLocationPlaceType;
  label: string;
  /** Distinct base locations whose name matches this type. */
  locations: number;
  /** Scenes at those locations. */
  scenes: number;
  shareOfScenes: number;
}

export interface ScreenplayLocationSpecificityTotal {
  specificity: ScreenplayLocationSpecificity;
  locations: number;
  scenes: number;
  shareOfScenes: number;
}

export interface ScreenplayLocationSensoryTotal {
  category: ScreenplayLocationSensoryCategory;
  label: string;
  count: number;
  /** Distinct places where the family occurs at least once. */
  places: number;
  shareOfSensory: number;
}

export interface ScreenplayLocationThird {
  third: 1 | 2 | 3;
  scenes: number;
  /** Distinct places first visited in this third. */
  newLocations: number;
  /** Distinct places visited at all in this third. */
  locationsVisited: number;
  actionWords: number;
  sensoryTotal: number;
}

export type ScreenplayLocationObservationCode =
  | "no-scenes"
  | "unnamed-location-scenes"
  | "single-location"
  | "single-use-locations"
  | "all-generic-names"
  | "name-variants"
  | "similar-names"
  | "mentioned-before-first-visit"
  | "deep-sublocation-path"
  | "no-sublocations"
  | "untracked-generic-names"
  | "late-new-location";

export interface ScreenplayLocationObservation {
  code: ScreenplayLocationObservationCode;
  /** Neutral statement of what was measured; no advice attached. */
  message: string;
  /** Scene indexes the message rests on. */
  refs: number[];
  names: string[];
}

export interface ScreenplayLocationDepthSummary {
  elements: number;
  scenes: number;
  namedScenes: number;
  unnamedScenes: number;
  distinctLocations: number;
  distinctPaths: number;
  distinctSublocations: number;
  scenesWithSublocation: number;
  deepestPathDepth: number;
  singleUseLocations: number;
  recurringLocations: number;
  returningLocations: number;
  totalReturns: number;
  longestGapScenes: number | null;
  /** Most-visited place (ties: earliest first visit, then name). */
  dominantLocation: string | null;
  dominantSceneShare: number;
  /** Herfindahl concentration of named-location scene shares (0..1):
   *  near 1 means the script stays in one place. */
  locationConcentration: number;
  meanScenesPerLocation: number | null;
  medianScenesPerLocation: number | null;
  meanNameWords: number | null;
  possessiveLocations: number;
  ownerSpeakerLocations: number;
  numberedLocations: number;
  variantGroups: number;
  similarPairs: number;
  trackedMentionLocations: number;
  untrackedMentionLocations: number;
  totalMentions: number;
  mentionsBeforeFirstVisit: number;
  locationsMentionedBeforeFirstVisit: number;
  sensoryTotal: number;
  actionWords: number;
  spokenWords: number;
  /** Scene index where the last new place is introduced, or null. */
  lastNewLocationScene: number | null;
  /** Scenes after the last new place was introduced. */
  scenesSinceLastNewLocation: number | null;
  speakers: number;
}

export interface ScreenplayLocationDepthReport {
  descriptiveOnly: true;
  summary: ScreenplayLocationDepthSummary;
  /** Place profiles by scene count, then first visit, then name. */
  locations: ScreenplayLocationProfile[];
  visits: ScreenplayLocationVisit[];
  placeTypes: ScreenplayLocationPlaceTypeTotal[];
  specificities: ScreenplayLocationSpecificityTotal[];
  sensory: ScreenplayLocationSensoryTotal[];
  similarNames: ScreenplayLocationSimilarPair[];
  /** Cumulative distinct places after each scene (index 0 = scene 1). */
  introductionCurve: number[];
  thirds: ScreenplayLocationThird[];
  observations: ScreenplayLocationObservation[];
  method: string[];
}

// ---------------------------------------------------------------------------
// Mention tracking
// ---------------------------------------------------------------------------

interface MentionTarget {
  key: string;
  location: string;
  firstScene: number;
  lastScene: number;
  tracked: boolean;
  untrackedReason: string | null;
  patterns: RegExp[];
}

function mentionPattern(form: string): RegExp | null {
  const tokens = form
    .replace(/[‘’]/g, "'")
    .toUpperCase()
    .match(/[A-Z0-9]+(?:'[A-Z]+)?/g) ?? [];
  const first = tokens[0];
  const kept = tokens.length > 1 && first !== undefined &&
      ARTICLES.has(first)
    ? tokens.slice(1)
    : tokens;
  if (kept.length === 0) return null;
  const body = kept
    .map((token) => escapeRegExp(token).replace(/'/g, "'?"))
    .join("\\s+");
  return new RegExp(`(?<![A-Za-z0-9'])${body}(?![A-Za-z0-9'])`, "gi");
}

function mentionTarget(
  profile: {
    key: string;
    location: string;
    variants: Array<{ form: string; scenes: number }>;
    analysis: ScreenplayLocationNameAnalysis;
    firstScene: number;
    lastScene: number;
  },
  resolved: ResolvedOptions,
): MentionTarget {
  const { analysis } = profile;
  const distinctive =
    analysis.specificity === "named" ||
    analysis.specificity === "possessive" ||
    analysis.specificity === "numbered" ||
    analysis.wordCount - (analysis.article ? 1 : 0) >= 2;
  const tracked = resolved.mentionGenericNames || distinctive;
  const forms = new Set<string>();
  for (const variant of profile.variants) forms.add(variant.form);
  if (analysis.nameTokens.length > 0) {
    const proper = analysis.nameTokens.join(" ");
    if (proper.length >= 4) forms.add(proper);
  }
  const patterns = tracked
    ? [...forms]
      .map(mentionPattern)
      .filter((pattern): pattern is RegExp => pattern !== null)
    : [];
  return {
    key: profile.key,
    location: profile.location,
    firstScene: profile.firstScene,
    lastScene: profile.lastScene,
    tracked,
    untrackedReason: tracked
      ? null
      : "Generic one-word name; mention tracking is off for these " +
        "unless mentionGenericNames is set.",
    patterns,
  };
}

function collectMentions(
  script: ScreenplayScript,
  visits: readonly ScreenplayLocationVisit[],
  targets: readonly MentionTarget[],
  resolved: ResolvedOptions,
): Map<string, ScreenplayLocationMention[]> {
  const byKey = new Map<string, ScreenplayLocationMention[]>(
    targets.map((target) => [target.key, []]),
  );
  const visitByElement = new Map(
    visits.map((visit) => [visit.elementIndex, visit]),
  );
  let current: ScreenplayLocationVisit | null = null;
  const channelOf = (
    type: string,
  ): ScreenplayLocationMentionChannel | null =>
    type === "action" || type === "dialogue" || type === "centered"
      ? type
      : type === "lyrics" && resolved.includeLyrics
        ? "lyrics"
        : null;
  script.elements.forEach((element, elementIndex) => {
    if (element.type === "scene_heading") {
      current = visitByElement.get(elementIndex) ?? null;
      return;
    }
    const channel = channelOf(element.type);
    if (channel === null) return;
    const masked = maskText(element.text);
    for (const target of targets) {
      if (!target.tracked) continue;
      const found: ScreenplayLocationMention[] = [];
      for (const pattern of target.patterns) {
        pattern.lastIndex = 0;
        let match: RegExpExecArray | null;
        while ((match = pattern.exec(masked)) !== null) {
          const sceneIndex = current?.sceneIndex ?? null;
          const relation: ScreenplayLocationMention["relation"] =
            current !== null && current.locationKey === target.key
              ? "at-location"
              : sceneIndex === null || sceneIndex < target.firstScene
                ? "before-first-visit"
                : sceneIndex > target.lastScene
                  ? "after-last-visit"
                  : "away";
          found.push({
            sceneIndex,
            atLocation: current?.location ?? null,
            elementIndex,
            channel,
            evidence: element.text.slice(
              match.index, match.index + match[0].length),
            start: match.index,
            end: match.index + match[0].length,
            relation,
          });
          if (pattern.lastIndex === match.index) pattern.lastIndex += 1;
        }
      }
      // A longer form containing a shorter one ("HARBORLIGHT INN"
      // over "HARBORLIGHT") is one mention, not two; two variant
      // forms matching the same span ("THE HARBOR" / "HARBOR") are
      // likewise one mention.
      const kept = found.filter(
        (mention, index) =>
          !found.some(
            (other, otherIndex) =>
              otherIndex !== index &&
              other.start <= mention.start &&
              other.end >= mention.end &&
              (other.end - other.start > mention.end - mention.start ||
                (other.start === mention.start &&
                  other.end === mention.end &&
                  otherIndex < index)),
          ),
      );
      byKey.get(target.key)?.push(
        ...kept.sort((a, b) => a.start - b.start),
      );
    }
  });
  return byKey;
}

function summariseMentions(
  target: MentionTarget,
  mentions: ScreenplayLocationMention[],
): ScreenplayLocationMentionSummary {
  const byChannel: Record<ScreenplayLocationMentionChannel, number> = {
    action: 0, dialogue: 0, lyrics: 0, centered: 0,
  };
  for (const mention of mentions) byChannel[mention.channel] += 1;
  const count = (relation: ScreenplayLocationMention["relation"]) =>
    mentions.filter((mention) => mention.relation === relation).length;
  return {
    tracked: target.tracked,
    untrackedReason: target.untrackedReason,
    total: mentions.length,
    byChannel,
    beforeFirstVisit: count("before-first-visit"),
    atLocation: count("at-location"),
    away: count("away"),
    afterLastVisit: count("after-last-visit"),
    scenesMentioning: [...new Set(
      mentions
        .map((mention) => mention.sceneIndex)
        .filter((scene): scene is number => scene !== null),
    )].sort((a, b) => a - b),
    mentions,
  };
}

// ---------------------------------------------------------------------------
// Similar names
// ---------------------------------------------------------------------------

function similarPairs(
  profiles: readonly ScreenplayLocationProfile[],
  resolved: ResolvedOptions,
): ScreenplayLocationSimilarPair[] {
  const pairs: ScreenplayLocationSimilarPair[] = [];
  for (let i = 0; i < profiles.length; i += 1) {
    for (let j = i + 1; j < profiles.length; j += 1) {
      const a = profiles[i];
      const b = profiles[j];
      const reasons: ScreenplayLocationSimilarReason[] = [];
      const tokensA = new Set(a.key.split(" ").filter(Boolean));
      const tokensB = new Set(b.key.split(" ").filter(Boolean));
      const subset = (small: Set<string>, big: Set<string>) =>
        small.size > 0 && small.size < big.size &&
        [...small].every((token) => big.has(token));
      if (subset(tokensA, tokensB) || subset(tokensB, tokensA)) {
        reasons.push("subset");
      }
      if (
        a.analysis.headToken !== null &&
        a.analysis.headToken === b.analysis.headToken
      ) {
        reasons.push("shared-head");
      }
      if (
        a.analysis.possessiveOwner !== null &&
        a.analysis.possessiveOwner === b.analysis.possessiveOwner
      ) {
        reasons.push("shared-owner");
      }
      const squashedA = a.key.replace(/ /g, "");
      const squashedB = b.key.replace(/ /g, "");
      const distance = editDistance(squashedA, squashedB);
      if (
        distance > 0 &&
        distance <= resolved.similarNameMaxEditDistance &&
        Math.min(squashedA.length, squashedB.length) >= 4
      ) {
        reasons.push("edit-distance");
      }
      if (reasons.length === 0) continue;
      pairs.push({
        locations: [a.location, b.location],
        keys: [a.key, b.key],
        reasons,
        editDistance: distance,
        sceneCounts: [a.sceneCount, b.sceneCount],
      });
    }
  }
  return pairs.sort(
    (x, y) =>
      y.reasons.length - x.reasons.length ||
      x.editDistance - y.editDistance ||
      x.locations[0].localeCompare(y.locations[0]) ||
      x.locations[1].localeCompare(y.locations[1]),
  );
}

// ---------------------------------------------------------------------------
// Report builder
// ---------------------------------------------------------------------------

function countShares(
  values: readonly string[],
): Array<{ value: string; count: number; share: number }> {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()]
    .map(([value, count]) => ({
      value, count, share: share(count, values.length),
    }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

function thirdOfScene(sceneIndex: number, scenes: number): 1 | 2 | 3 {
  if (scenes <= 0) return 1;
  return Math.min(3, Math.floor(((sceneIndex - 1) * 3) / scenes) + 1) as
    1 | 2 | 3;
}

/**
 * The full descriptive report: place profiles with name analysis,
 * arrival/return shape, sensory signature, and mentions; scene
 * visits; place-type, specificity, and sensory totals; similar-name
 * pairs; the new-place introduction curve and thirds; and factual
 * observations. No score or advice anywhere.
 */
export function buildScreenplayLocationDepthReport(
  script: ScreenplayScript,
  options: ScreenplayLocationDepthOptions = {},
): ScreenplayLocationDepthReport {
  const resolved = resolveOptions(options);
  const visits = buildVisits(script, resolved);
  const scenes = visits.length;
  const namedVisits = visits.filter((visit) => visit.locationKey !== null);

  // Speakers anywhere (for possessive-owner association).
  const speakerKeys = new Set<string>();
  for (const element of script.elements) {
    if (element.type === "character") {
      const key = element.text.trim().replace(/\s+/g, " ").toUpperCase();
      if (key !== "") speakerKeys.add(key);
    }
  }

  // Group visits by base-location key, first-visit order.
  const groups = new Map<string, ScreenplayLocationVisit[]>();
  for (const visit of namedVisits) {
    const key = visit.locationKey as string;
    const group = groups.get(key) ?? [];
    group.push(visit);
    groups.set(key, group);
  }

  const profiles: ScreenplayLocationProfile[] = [];
  for (const [key, group] of groups) {
    const location = group[0].location as string;
    const variantCounts = new Map<string, number>();
    for (const visit of group) {
      const form = visit.locationAsWritten as string;
      variantCounts.set(form, (variantCounts.get(form) ?? 0) + 1);
    }
    const variants = [...variantCounts.entries()]
      .map(([form, count]) => ({ form, scenes: count }))
      .sort((a, b) => b.scenes - a.scenes || a.form.localeCompare(b.form));
    const analysis = classifyScreenplayLocationName(location);

    const subGroups = new Map<string, ScreenplayLocationVisit[]>();
    for (const visit of group) {
      if (visit.sublocation === null) continue;
      const subKey = normalizeScreenplayLocationKey(visit.sublocation);
      const subGroup = subGroups.get(subKey) ?? [];
      subGroup.push(visit);
      subGroups.set(subKey, subGroup);
    }
    const sublocations: ScreenplayLocationSublocation[] =
      [...subGroups.entries()].map(([subKey, subGroup]) => {
        const forms = new Map<string, number>();
        for (const visit of subGroup) {
          const form = visit.sublocation as string;
          forms.set(form, (forms.get(form) ?? 0) + 1);
        }
        const display = [...forms.entries()]
          .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
        return {
          sublocation: display,
          key: subKey,
          sceneCount: subGroup.length,
          sceneIndexes: subGroup.map((visit) => visit.sceneIndex),
          analysis: classifyScreenplayLocationName(display),
        };
      }).sort(
        (a, b) =>
          b.sceneCount - a.sceneCount ||
          a.sublocation.localeCompare(b.sublocation),
      );

    const sensory = emptySensoryCounts();
    for (const visit of group) {
      for (const category of SCREENPLAY_LOCATION_SENSORY_CATEGORIES) {
        sensory[category] += visit.sensory[category];
      }
    }
    const placeSensoryTotal = sensoryTotal(sensory);
    const sensorySignature = SCREENPLAY_LOCATION_SENSORY_CATEGORIES
      .map((category, order) => ({
        category,
        label: SCREENPLAY_LOCATION_SENSORY_DEFS[category].label,
        count: sensory[category],
        shareOfPlaceSensory: share(sensory[category], placeSensoryTotal),
        order,
      }))
      .filter((row) => row.count > 0)
      .sort((a, b) => b.count - a.count || a.order - b.order)
      .map(({ order: _order, ...row }) => row);

    const gaps = group
      .map((visit) => visit.gapScenes)
      .filter((gap): gap is number => gap !== null);
    const speakers: string[] = [];
    const seenSpeakers = new Set<string>();
    for (const visit of group) {
      for (const speaker of visit.speakers) {
        const speakerKey = speaker.toUpperCase();
        if (!seenSpeakers.has(speakerKey)) {
          seenSpeakers.add(speakerKey);
          speakers.push(speaker);
        }
      }
    }
    const first = group[0];
    const last = group[group.length - 1];
    profiles.push({
      location,
      key,
      variants,
      analysis,
      sceneCount: group.length,
      sceneShare: share(group.length, scenes),
      sceneIndexes: group.map((visit) => visit.sceneIndex),
      firstScene: first.sceneIndex,
      lastScene: last.sceneIndex,
      spanScenes: last.sceneIndex - first.sceneIndex + 1,
      returns: group.filter((visit) => visit.isReturn).length,
      consecutiveStays: group.filter(
        (visit) => visit.isConsecutiveStay).length,
      gaps,
      longestGapScenes: gaps.length > 0 ? Math.max(...gaps) : null,
      introducedThird: thirdOfScene(first.sceneIndex, scenes),
      singleUse: group.length === 1,
      sublocations,
      scenesWithoutSublocation: group.filter(
        (visit) => visit.sublocation === null).length,
      pathCount: new Set(group.map((visit) => visit.path)).size,
      deepestPathDepth: Math.max(...group.map((visit) => visit.pathDepth)),
      interiorScenes: group.filter(
        (visit) => visit.interiorExterior === "INT").length,
      exteriorScenes: group.filter(
        (visit) => visit.interiorExterior === "EXT").length,
      intExtScenes: group.filter(
        (visit) => visit.interiorExterior === "INT/EXT").length,
      establishingScenes: group.filter(
        (visit) => visit.interiorExterior === "EST").length,
      noPrefixScenes: group.filter(
        (visit) => visit.interiorExterior === null).length,
      dayScenes: group.filter((visit) => visit.dayNight === "DAY").length,
      nightScenes: group.filter(
        (visit) => visit.dayNight === "NIGHT").length,
      unspecifiedDayNightScenes: group.filter(
        (visit) => visit.dayNight === null).length,
      timesOfDay: countShares(
        group.map((visit) => visit.timeOfDay ?? "NONE")),
      speakers,
      ownerIsSpeaker: analysis.possessiveOwner !== null &&
        speakerKeys.has(analysis.possessiveOwner),
      actionBlocks: group.reduce((sum, v) => sum + v.actionBlocks, 0),
      actionWords: group.reduce((sum, v) => sum + v.actionWords, 0),
      spokenWords: group.reduce((sum, v) => sum + v.spokenWords, 0),
      firstVisitActionWords: first.actionWords,
      firstVisitOpeningWords: first.openingActionWords,
      meanLaterVisitActionWords: mean(
        group.slice(1).map((visit) => visit.actionWords)),
      meanActionWordsPerVisit: mean(group.map((visit) => visit.actionWords)),
      sensory,
      sensoryTotal: placeSensoryTotal,
      sensorySignature,
      // Filled in below, once every target is known.
      mentions: {
        tracked: false,
        untrackedReason: null,
        total: 0,
        byChannel: { action: 0, dialogue: 0, lyrics: 0, centered: 0 },
        beforeFirstVisit: 0,
        atLocation: 0,
        away: 0,
        afterLastVisit: 0,
        scenesMentioning: [],
        mentions: [],
      },
    });
  }

  const targets = profiles.map((profile) => mentionTarget(profile, resolved));
  const mentionsByKey = collectMentions(script, visits, targets, resolved);
  profiles.forEach((profile, index) => {
    profile.mentions = summariseMentions(
      targets[index], mentionsByKey.get(profile.key) ?? []);
  });
  profiles.sort(
    (a, b) =>
      b.sceneCount - a.sceneCount ||
      a.firstScene - b.firstScene ||
      a.location.localeCompare(b.location),
  );

  const similarNames = similarPairs(profiles, resolved);

  const placeTypes: ScreenplayLocationPlaceTypeTotal[] =
    SCREENPLAY_LOCATION_PLACE_TYPES.map((type) => {
      const matching = profiles.filter(
        (profile) => profile.analysis.placeTypes.includes(type));
      const matchingScenes = matching.reduce(
        (sum, profile) => sum + profile.sceneCount, 0);
      return {
        type,
        label: SCREENPLAY_LOCATION_PLACE_TYPE_DEFS[type].label,
        locations: matching.length,
        scenes: matchingScenes,
        shareOfScenes: share(matchingScenes, scenes),
      };
    });

  const specificities: ScreenplayLocationSpecificityTotal[] =
    SCREENPLAY_LOCATION_SPECIFICITIES.map((specificity) => {
      const matching = profiles.filter(
        (profile) => profile.analysis.specificity === specificity);
      const matchingScenes = matching.reduce(
        (sum, profile) => sum + profile.sceneCount, 0);
      return {
        specificity,
        locations: matching.length,
        scenes: matchingScenes,
        shareOfScenes: share(matchingScenes, scenes),
      };
    });

  const totalSensory = profiles.reduce(
    (sum, profile) => sum + profile.sensoryTotal, 0);
  const sensory: ScreenplayLocationSensoryTotal[] =
    SCREENPLAY_LOCATION_SENSORY_CATEGORIES.map((category) => {
      const count = profiles.reduce(
        (sum, profile) => sum + profile.sensory[category], 0);
      return {
        category,
        label: SCREENPLAY_LOCATION_SENSORY_DEFS[category].label,
        count,
        places: profiles.filter(
          (profile) => profile.sensory[category] > 0).length,
        shareOfSensory: share(count, totalSensory),
      };
    });

  const introductionCurve: number[] = [];
  {
    const seen = new Set<string>();
    for (const visit of visits) {
      if (visit.locationKey !== null) seen.add(visit.locationKey);
      introductionCurve.push(seen.size);
    }
  }
  const lastNew = profiles.length > 0
    ? Math.max(...profiles.map((profile) => profile.firstScene))
    : null;

  const thirds: ScreenplayLocationThird[] = ([1, 2, 3] as const).map(
    (third) => {
      const inThird = visits.filter(
        (visit) => thirdOfScene(visit.sceneIndex, scenes) === third);
      return {
        third,
        scenes: inThird.length,
        newLocations: profiles.filter(
          (profile) => profile.introducedThird === third).length,
        locationsVisited: new Set(
          inThird
            .map((visit) => visit.locationKey)
            .filter((key): key is string => key !== null),
        ).size,
        actionWords: inThird.reduce((sum, v) => sum + v.actionWords, 0),
        sensoryTotal: inThird.reduce((sum, v) => sum + v.sensoryTotal, 0),
      };
    },
  );

  const dominant = profiles.length > 0 ? profiles[0] : null;
  const namedScenes = namedVisits.length;
  const concentration = namedScenes > 0
    ? round(profiles.reduce(
      (sum, profile) => sum + (profile.sceneCount / namedScenes) ** 2, 0), 4)
    : 0;
  const allGaps = profiles.flatMap((profile) => profile.gaps);

  const summary: ScreenplayLocationDepthSummary = {
    elements: script.elements.length,
    scenes,
    namedScenes,
    unnamedScenes: scenes - namedScenes,
    distinctLocations: profiles.length,
    distinctPaths: new Set(namedVisits.map((visit) => visit.path)).size,
    distinctSublocations: new Set(
      namedVisits
        .filter((visit) => visit.sublocation !== null)
        .map((visit) =>
          `${visit.locationKey} - ` +
          normalizeScreenplayLocationKey(visit.sublocation as string)),
    ).size,
    scenesWithSublocation: namedVisits.filter(
      (visit) => visit.sublocation !== null).length,
    deepestPathDepth: visits.length > 0
      ? Math.max(...visits.map((visit) => visit.pathDepth))
      : 0,
    singleUseLocations: profiles.filter((p) => p.singleUse).length,
    recurringLocations: profiles.filter((p) => !p.singleUse).length,
    returningLocations: profiles.filter((p) => p.returns > 0).length,
    totalReturns: profiles.reduce((sum, p) => sum + p.returns, 0),
    longestGapScenes: allGaps.length > 0 ? Math.max(...allGaps) : null,
    dominantLocation: dominant?.location ?? null,
    dominantSceneShare: dominant?.sceneShare ?? 0,
    locationConcentration: concentration,
    meanScenesPerLocation: mean(profiles.map((p) => p.sceneCount)),
    medianScenesPerLocation: median(profiles.map((p) => p.sceneCount)),
    meanNameWords: mean(profiles.map((p) => p.analysis.wordCount)),
    possessiveLocations: profiles.filter(
      (p) => p.analysis.specificity === "possessive").length,
    ownerSpeakerLocations: profiles.filter((p) => p.ownerIsSpeaker).length,
    numberedLocations: profiles.filter(
      (p) => p.analysis.specificity === "numbered").length,
    variantGroups: profiles.filter((p) => p.variants.length > 1).length,
    similarPairs: similarNames.length,
    trackedMentionLocations: profiles.filter(
      (p) => p.mentions.tracked).length,
    untrackedMentionLocations: profiles.filter(
      (p) => !p.mentions.tracked).length,
    totalMentions: profiles.reduce((sum, p) => sum + p.mentions.total, 0),
    mentionsBeforeFirstVisit: profiles.reduce(
      (sum, p) => sum + p.mentions.beforeFirstVisit, 0),
    locationsMentionedBeforeFirstVisit: profiles.filter(
      (p) => p.mentions.beforeFirstVisit > 0).length,
    sensoryTotal: totalSensory,
    actionWords: visits.reduce((sum, v) => sum + v.actionWords, 0),
    spokenWords: visits.reduce((sum, v) => sum + v.spokenWords, 0),
    lastNewLocationScene: lastNew,
    scenesSinceLastNewLocation: lastNew === null ? null : scenes - lastNew,
    speakers: speakerKeys.size,
  };

  const observations = buildObservations(
    visits, profiles, similarNames, summary);

  return {
    descriptiveOnly: true,
    summary,
    locations: profiles,
    visits,
    placeTypes,
    specificities,
    sensory,
    similarNames,
    introductionCurve,
    thirds,
    observations,
    method: [
      "Locations group by a normalised name key: case folded, " +
        "punctuation and apostrophes removed, a leading article " +
        "dropped. The display name is the most frequent raw form.",
      "Specificity (generic / qualified-generic / numbered / named / " +
        "possessive) and place types are surface readings of the " +
        "name's words against the lexicons in this module; they " +
        "describe the name on the page, not the place imagined.",
      "Sensory counts are environment words in action lines only, " +
        "grouped by family; a word in two families counts for both. " +
        "Dialogue is not scanned for sensory words.",
      "Mentions are tracked place-names occurring in action, " +
        "dialogue, centered text" +
        (resolved.includeLyrics ? ", and lyrics" : "") +
        ", matched case-insensitively on word boundaries with " +
        "inline notes masked. Generic one-word names are " +
        (resolved.mentionGenericNames
          ? "tracked because mentionGenericNames is set."
          : "not tracked unless mentionGenericNames is set."),
      "Similar-name pairs report resemblance (subset, shared head " +
        "noun, shared owner, edit distance at most " +
        `${resolved.similarNameMaxEditDistance}); whether two ` +
        "similar names are one place is the writer's call, and " +
        "nothing here merges them.",
      "Thirds split scenes by position in the script, not by pages " +
        "or acts. Word counts strip inline [[notes]] and Fountain " +
        "emphasis markers.",
    ],
  };
}

function buildObservations(
  visits: readonly ScreenplayLocationVisit[],
  profiles: readonly ScreenplayLocationProfile[],
  similarNames: readonly ScreenplayLocationSimilarPair[],
  summary: ScreenplayLocationDepthSummary,
): ScreenplayLocationObservation[] {
  const observations: ScreenplayLocationObservation[] = [];
  const push = (
    code: ScreenplayLocationObservationCode,
    message: string,
    refs: number[] = [],
    names: string[] = [],
  ) => observations.push({ code, message, refs, names });

  if (summary.scenes === 0) {
    push("no-scenes", "The script has no scene headings, so it names no places.");
    return observations;
  }
  const unnamed = visits.filter((visit) => visit.locationKey === null);
  if (unnamed.length > 0) {
    push(
      "unnamed-location-scenes",
      `${unnamed.length} scene(s) name no location in the heading.`,
      unnamed.map((visit) => visit.sceneIndex),
    );
  }
  if (profiles.length === 1) {
    push(
      "single-location",
      `Every named scene is set at one place: ${profiles[0].location}.`,
      profiles[0].sceneIndexes,
      [profiles[0].location],
    );
  }
  const singleUse = profiles.filter((profile) => profile.singleUse);
  if (singleUse.length > 0 && profiles.length > 1) {
    push(
      "single-use-locations",
      `${singleUse.length} of ${profiles.length} place(s) are ` +
        "visited in exactly one scene.",
      singleUse.map((profile) => profile.firstScene),
      singleUse.map((profile) => profile.location),
    );
  }
  if (
    profiles.length > 0 &&
    profiles.every((profile) =>
      profile.analysis.specificity === "generic" ||
      profile.analysis.specificity === "qualified-generic")
  ) {
    push(
      "all-generic-names",
      "Every place-name reads as generic or qualified-generic; no " +
        "name carries a proper-name, possessive, or number token.",
      [],
      profiles.map((profile) => profile.location),
    );
  }
  const variantGroups = profiles.filter(
    (profile) => profile.variants.length > 1);
  if (variantGroups.length > 0) {
    push(
      "name-variants",
      `${variantGroups.length} place(s) are written in more than ` +
        "one raw form and grouped by normalised key.",
      variantGroups.map((profile) => profile.firstScene),
      variantGroups.flatMap((profile) =>
        profile.variants.map((variant) => variant.form)),
    );
  }
  if (similarNames.length > 0) {
    push(
      "similar-names",
      `${similarNames.length} pair(s) of distinct place-names ` +
        "resemble each other; they are reported, not merged.",
      [],
      similarNames.flatMap((pair) => [...pair.locations]),
    );
  }
  const mentionedEarly = profiles.filter(
    (profile) => profile.mentions.beforeFirstVisit > 0);
  if (mentionedEarly.length > 0) {
    push(
      "mentioned-before-first-visit",
      `${mentionedEarly.length} place(s) are named in action or ` +
        "dialogue before the script first goes there.",
      mentionedEarly.map((profile) => profile.firstScene),
      mentionedEarly.map((profile) => profile.location),
    );
  }
  if (summary.deepestPathDepth >= 3) {
    const deep = visits.filter((visit) => visit.pathDepth >= 3);
    push(
      "deep-sublocation-path",
      `${deep.length} scene(s) nest the place three or more ` +
        "segments deep (base plus two or more sublocations).",
      deep.map((visit) => visit.sceneIndex),
      deep.map((visit) => visit.path as string),
    );
  } else if (summary.scenesWithSublocation === 0 && profiles.length > 0) {
    push(
      "no-sublocations",
      "No scene heading carries a sublocation segment.",
    );
  }
  const untracked = profiles.filter(
    (profile) => !profile.mentions.tracked);
  if (untracked.length > 0) {
    push(
      "untracked-generic-names",
      `Mentions are not tracked for ${untracked.length} generic ` +
        "one-word place-name(s).",
      untracked.map((profile) => profile.firstScene),
      untracked.map((profile) => profile.location),
    );
  }
  if (
    summary.lastNewLocationScene !== null &&
    summary.scenes >= 6 &&
    summary.lastNewLocationScene > summary.scenes - 2 &&
    profiles.length > 1
  ) {
    const late = profiles.filter(
      (profile) => profile.firstScene === summary.lastNewLocationScene);
    push(
      "late-new-location",
      "A new place is first visited in the final two scenes: " +
        late.map((profile) => profile.location).join(", ") + ".",
      [summary.lastNewLocationScene],
      late.map((profile) => profile.location),
    );
  }
  return observations;
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplayLocationDepthOptions {
  /** Place rows to print (default all); the remainder is counted. */
  maxLocations?: number;
  /** Similar-name rows to print (default all). */
  maxSimilarNames?: number;
  includeLocations?: boolean;
  includeSimilarNames?: boolean;
  includeObservations?: boolean;
}

function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ");
}

/** Markdown sheet for the report. Descriptive figures only. */
export function renderScreenplayLocationDepthReport(
  report: ScreenplayLocationDepthReport,
  options: RenderScreenplayLocationDepthOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Location depth — the places as written");
  lines.push("");
  lines.push(
    `Scenes: ${summary.scenes} · Places: ${summary.distinctLocations} · ` +
      `Paths: ${summary.distinctPaths} · Sublocations: ` +
      `${summary.distinctSublocations} · Speakers: ${summary.speakers}`,
  );
  lines.push(
    `Single-use places: ${summary.singleUseLocations} · Recurring: ` +
      `${summary.recurringLocations} · Returns after leaving: ` +
      `${summary.totalReturns} · Longest gap: ` +
      `${summary.longestGapScenes ?? "—"} scene(s)`,
  );
  lines.push(
    `Dominant place: ${summary.dominantLocation ?? "none"} ` +
      `(${percent(summary.dominantSceneShare)} of scenes) · ` +
      `Concentration: ${summary.locationConcentration}`,
  );
  lines.push(
    `Sensory words in action: ${summary.sensoryTotal} · Tracked ` +
      `place mentions: ${summary.totalMentions} ` +
      `(${summary.mentionsBeforeFirstVisit} before first visit)`,
  );
  lines.push("");

  lines.push("## Name specificity");
  lines.push("");
  lines.push("| Specificity | Places | Scenes | Share of scenes |");
  lines.push("| --- | ---: | ---: | ---: |");
  for (const row of report.specificities) {
    lines.push(
      `| ${row.specificity} | ${row.locations} | ${row.scenes} | ` +
        `${percent(row.shareOfScenes)} |`,
    );
  }
  lines.push("");

  const typeText = report.placeTypes
    .filter((row) => row.locations > 0)
    .map((row) => `${row.label} ${row.locations}`)
    .join(" · ");
  lines.push(`Place types by distinct place: ${typeText || "none"}`);
  const sensoryText = report.sensory
    .filter((row) => row.count > 0)
    .map((row) => `${row.label} ${row.count}`)
    .join(" · ");
  lines.push(`Sensory families in action: ${sensoryText || "none"}`);
  const thirdText = report.thirds
    .map((row) =>
      `third ${row.third}: ${row.newLocations} new of ` +
      `${row.locationsVisited} visited`)
    .join(" · ");
  lines.push(`New places by script third: ${thirdText}`);
  lines.push("");

  if (options.includeLocations !== false) {
    lines.push("## Places");
    lines.push("");
    if (report.locations.length === 0) {
      lines.push("No named places in the script.");
    } else {
      lines.push(
        "| Place | Specificity | Types | Scenes | First–last | " +
          "Returns | Sublocations | Sensory signature | Mentions |",
      );
      lines.push(
        "| --- | --- | --- | ---: | --- | ---: | --- | --- | ---: |",
      );
      const maxLocations = options.maxLocations ?? report.locations.length;
      const shown = report.locations.slice(0, Math.max(0, maxLocations));
      for (const profile of shown) {
        const signature = profile.sensorySignature
          .slice(0, 3)
          .map((row) => `${row.label} ${row.count}`)
          .join(", ");
        lines.push(
          `| ${cell(profile.location)} | ` +
            `${profile.analysis.specificity} | ` +
            `${profile.analysis.placeTypes.join(", ") || "—"} | ` +
            `${profile.sceneCount} | ` +
            `${profile.firstScene}–${profile.lastScene} | ` +
            `${profile.returns} | ` +
            `${cell(profile.sublocations
              .map((sub) => sub.sublocation).join(", ") || "—")} | ` +
            `${cell(signature || "—")} | ` +
            `${profile.mentions.tracked ? profile.mentions.total : "—"} |`,
        );
      }
      if (report.locations.length > shown.length) {
        lines.push("");
        lines.push(
          `…and ${report.locations.length - shown.length} more place(s).`);
      }
    }
    lines.push("");
  }

  if (options.includeSimilarNames !== false) {
    lines.push("## Similar names");
    lines.push("");
    if (report.similarNames.length === 0) {
      lines.push("No distinct place-names resemble each other.");
    } else {
      const maxSimilar = options.maxSimilarNames ??
        report.similarNames.length;
      const shown = report.similarNames.slice(0, Math.max(0, maxSimilar));
      for (const pair of shown) {
        lines.push(
          `- ${cell(pair.locations[0])} / ${cell(pair.locations[1])} ` +
            `(${pair.reasons.join(", ")}; edit distance ` +
            `${pair.editDistance})`,
        );
      }
      if (report.similarNames.length > shown.length) {
        lines.push(
          `…and ${report.similarNames.length - shown.length} more pair(s).`);
      }
    }
    lines.push("");
  }

  if (options.includeObservations !== false) {
    lines.push("## Observations");
    lines.push("");
    if (report.observations.length === 0) {
      lines.push("No observations.");
    } else {
      for (const observation of report.observations) {
        lines.push(`- ${observation.message}`);
      }
    }
    lines.push("");
  }

  lines.push("## Method");
  lines.push("");
  for (const note of report.method) {
    lines.push(`- ${note}`);
  }
  lines.push("");
  return lines.join("\n");
}
