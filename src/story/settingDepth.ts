// VersoPad wave19 lane3 — setting depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like conflictDepth.ts / worldDepth.ts /
// themeDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists setting
// definitions and visits and owns undo; views render these
// derivations.
//
// A setting here is a writer-declared PLACE as the document uses it:
// what kind of space it is, how wide it reaches, who may enter, how
// it is laid out and sensed, and writer-tagged visits recording
// where it is live in the document, in what role and mode, at what
// time and in what weather, in what condition, through which senses,
// and how hard the place itself pushes on the people in it. Nothing
// is inferred from manuscript text: a section the writer has not
// tagged has no setting here, however vivid its description reads,
// and a place named in dialogue is not a visit until tagged.
//
// Deliberately distinct from its neighbours:
//   - codex.ts records ENTITIES (including locations) and where their
//     names are mentioned. A setting is not a mention track: it is a
//     space with layout, access, condition, and weather, and a visit
//     records the document being there (or remembering, describing,
//     or imagining it), not a name occurring. linkedEntityIds names
//     the codex connection without merging the two.
//   - worldDepth.ts records CLAIMS about how the world works ("iron
//     cannot cross running water") and whether sections keep or
//     break them. A setting's constraints field is the writer's note
//     on what this place allows; nothing here checks canon, and a
//     ruined kitchen breaks no world rule by being ruined.
//   - continuity.ts checks timeline order and mention tracks. Time
//     of day, season, and weather here are conditions of a visit,
//     recorded per tag; this module never orders story time or
//     flags a sequence as impossible — night after night may be the
//     point.
//   - sceneVoice.ts marks scene/voice blocks and stage directions.
//     A visit is not a block: several settings can be tagged in one
//     section (the room, and the harbour remembered inside it), and
//     the primary-setting sequence below is derived from tags, not
//     from block boundaries.
//   - conflictDepth.ts / themeDepth.ts track opposition and ideas.
//     A setting may host either (linkedThemeIds), and its agency
//     records how hard the place pushes, but a pressuring place is
//     not a declared conflict and a meaningful one is not a theme.
//
// Descriptive, never graded, and deliberately no composite "setting
// score": a single room held for a whole novel, a road that never
// repeats, a home returned to ruined, and a backdrop glimpsed once
// are all structures. Each setting gets separate, inspectable
// derivations —
//   1. Declared shape: kind, scale, access, status, region and era,
//      layout, sensory signature, atmosphere, history, meaning, and
//      constraints, with a checklist of which the writer has
//      actually declared (a checklist, not a grade — a threshold
//      glimpsed once may legitimately declare almost nothing).
//   2. Tagged visits per section: role (home, refuge, transit, …),
//      mode (present, remembered, described, …), time of day,
//      season, weather, condition (pristine … ruined, restored,
//      transformed), prominence, agency (0–3, optional: backdrop to
//      acting), and which senses the visit is tagged through.
//   3. Track derivations: presence shape and spread, gaps and
//      returns, runs, opening/middle/closing balance, role/mode/
//      time/season/weather/condition mixes, sensory coverage and
//      sight-only visits, the condition trajectory (wear rising or
//      recovering, restorations and transformations), agency
//      profile, day/twilight/night balance, and how the place is
//      left at its last visit.
//   4. Cross-setting derivations: per-section load and primary
//      setting, the primary-setting sequence (stays, transitions
//      between adjacent sections, longest stay, home base, return
//      to the opening place), co-occurrence, concentration of visits
//      across settings, kind/scale/access/status mixes, senses never
//      used anywhere, and the declared spatial nesting (a kitchen
//      inside a house inside a town: roots, orphans, cycles, whether
//      a child's tagged span sits inside its parent's).
//
// Heuristics, stated plainly: presence shapes use documented
// thresholds over section positions (see
// classifySettingPresenceShape); segment balance splits sections
// into opening/middle/closing thirds by count; condition wear ranks
// order pristine…ruined for trajectory reporting only — "restored"
// and "transformed" carry no wear rank, because a restored room is
// not the pristine room back again; concentration is Shannon
// entropy over visit shares with the effective setting count exp(H)
// beside it; word share is reported only when every section carries
// a word count, so a partial count never silently reweights the
// document. The primary setting of a section is the highest-
// prominence tag, ties broken by definition order and reported as
// ties; transitions count only between ADJACENT sections that both
// have a primary setting, so an untagged gap breaks the journey
// rather than inventing a move across it.
//
// PRIVACY: same limit as codex.ts — callers must not compute or store
// setting data for locked private documents.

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

export interface SettingDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Setting/section the note is about, when there is one. */
  refId: string | null;
}

export interface SettingMixEntry<T extends string> {
  id: T;
  count: number;
  /** count / total visits (or definitions), rounded to 4 places. */
  share: number;
}

const mixOf = <T extends string>(
  values: readonly T[],
  catalog: readonly T[],
): SettingMixEntry<T>[] => {
  const counts = new Map<T, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  return catalog
    .filter((id) => (counts.get(id) ?? 0) > 0)
    .map((id) => ({
      id,
      count: counts.get(id) as number,
      share: share(counts.get(id) as number, values.length),
    }));
};

/* ------------------------------------------------------------------ */
/* Vocabularies: kind, scale, access, status (descriptive catalogs)    */
/* ------------------------------------------------------------------ */

export interface SettingVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** What sort of space this is. Closed vocabulary so mixes are
 *  comparable; "unspecified" is a legitimate declaration, not a
 *  missing one. No kind ranks above another: a threshold can carry
 *  more story than a region. */
export const SETTING_KINDS = [
  "interior", "exterior", "threshold", "vehicle", "virtual",
  "imagined", "unspecified",
] as const;
export type SettingKind = (typeof SETTING_KINDS)[number];

export const SETTING_KIND_DEFS: readonly SettingVocabDef<SettingKind>[] = [
  { id: "interior", name: "Interior",
    description: "An enclosed space: a room, a hall, a cellar, a cockpit." },
  { id: "exterior", name: "Exterior",
    description: "Open air: a street, a field, a harbour, a roof." },
  { id: "threshold", name: "Threshold",
    description: "A between-space: a doorway, a bridge, a border, a shore, a stair." },
  { id: "vehicle", name: "Vehicle",
    description: "A moving enclosure: a train carriage, a boat, a caravan, a lift." },
  { id: "virtual", name: "Virtual",
    description: "A made space entered through a device, a game, or a shared system." },
  { id: "imagined", name: "Imagined",
    description: "A place that exists as memory, dream, plan, or story within the story." },
  { id: "unspecified", name: "Unspecified",
    description: "Kind not recorded. The setting still counts everywhere else." },
];

export function settingKindById(
  id: string,
): SettingVocabDef<SettingKind> | null {
  return SETTING_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/** How wide the place reaches, writer-judged. Scale is reach, not
 *  importance: a nook can be the centre of a novel. */
export const SETTING_SCALES = [
  "nook", "room", "building", "grounds", "settlement", "region",
  "world", "unspecified",
] as const;
export type SettingScale = (typeof SETTING_SCALES)[number];

export const SETTING_SCALE_DEFS: readonly SettingVocabDef<SettingScale>[] = [
  { id: "nook", name: "Nook",
    description: "A corner, a seat, a hiding place — space for one body or two." },
  { id: "room", name: "Room",
    description: "One enclosed or bounded space people gather in." },
  { id: "building", name: "Building",
    description: "A house, a workplace, a vessel — several rooms under one name." },
  { id: "grounds", name: "Grounds",
    description: "A bounded outdoor extent: a yard, a campus, a harbour, a wood." },
  { id: "settlement", name: "Settlement",
    description: "A village, town, district, or city treated as one place." },
  { id: "region", name: "Region",
    description: "A country, coast, desert, or stretch of road between places." },
  { id: "world", name: "World",
    description: "A planet, realm, or whole order of places under one name." },
  { id: "unspecified", name: "Unspecified",
    description: "Scale not recorded." },
];

export function settingScaleById(
  id: string,
): SettingVocabDef<SettingScale> | null {
  return SETTING_SCALE_DEFS.find((d) => d.id === id) ?? null;
}

/** Who may enter, as the writer declares it. Access is a property
 *  of the place in the story's terms, not of any one visit: a
 *  private room can be entered in a scene, and that entry is the
 *  scene's business, recorded in its role and note. */
export const SETTING_ACCESSES = [
  "public", "communal", "private", "restricted", "hidden",
  "unspecified",
] as const;
export type SettingAccess = (typeof SETTING_ACCESSES)[number];

export const SETTING_ACCESS_DEFS: readonly SettingVocabDef<SettingAccess>[] = [
  { id: "public", name: "Public",
    description: "Anyone may enter; strangers belong here as much as anyone." },
  { id: "communal", name: "Communal",
    description: "Shared by a household, crew, congregation, or neighbourhood." },
  { id: "private", name: "Private",
    description: "One person or family; entry is by invitation or trespass." },
  { id: "restricted", name: "Restricted",
    description: "Entry is gated by rank, key, rite, money, or permission." },
  { id: "hidden", name: "Hidden",
    description: "Its existence or entrance is secret in the story's terms." },
  { id: "unspecified", name: "Unspecified",
    description: "Access not recorded." },
];

export function settingAccessById(
  id: string,
): SettingVocabDef<SettingAccess> | null {
  return SETTING_ACCESS_DEFS.find((d) => d.id === id) ?? null;
}

/** The writer's declared lifecycle for the setting as a whole.
 *  Kept separate from visit conditions: status is intent, visits
 *  are where the place actually stands on the page, and the
 *  analysis reports where the two disagree without correcting
 *  either. A retired place may still be remembered in a late
 *  section; that is recorded, not repaired. */
export const SETTING_STATUSES = [
  "planned", "active", "dormant", "retired",
] as const;
export type SettingStatus = (typeof SETTING_STATUSES)[number];

export const SETTING_STATUS_DEFS: readonly SettingVocabDef<SettingStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared for later; may have no visits yet." },
  { id: "active", name: "Active",
    description: "Live in the current draft and expected to be visited again." },
  { id: "dormant", name: "Dormant",
    description: "Deliberately set down for now; a return is still possible." },
  { id: "retired", name: "Retired",
    description: "Cut, destroyed, or left behind; kept so its visits stay legible." },
];

export function settingStatusById(
  id: string,
): SettingVocabDef<SettingStatus> | null {
  return SETTING_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies: visit role, mode, time, season, weather, condition    */
/* ------------------------------------------------------------------ */

/** What the place is doing in this visit — its function for the
 *  people in it. The same kitchen can be home in one section,
 *  confinement in the next, and backdrop in a third; role is per
 *  visit, never a property of the definition. */
export const SETTING_ROLES = [
  "home", "refuge", "workplace", "transit", "gathering",
  "confinement", "battleground", "discovery", "ritual", "backdrop",
  "unspecified",
] as const;
export type SettingRole = (typeof SETTING_ROLES)[number];

export const SETTING_ROLE_DEFS: readonly SettingVocabDef<SettingRole>[] = [
  { id: "home", name: "Home",
    description: "Where someone lives; the place they return to and are known in." },
  { id: "refuge", name: "Refuge",
    description: "Safety, hiding, or rest — the place that keeps something out." },
  { id: "workplace", name: "Workplace",
    description: "Labour happens here; the place has a job and a routine." },
  { id: "transit", name: "Transit",
    description: "Passed through on the way elsewhere: a road, a platform, a corridor." },
  { id: "gathering", name: "Gathering",
    description: "People assemble here: a market, a hall, a table, a square." },
  { id: "confinement", name: "Confinement",
    description: "Someone is kept here, or cannot easily leave." },
  { id: "battleground", name: "Battleground",
    description: "The place is contested, fought over, or fought in." },
  { id: "discovery", name: "Discovery",
    description: "Something is found, learned, or first seen here." },
  { id: "ritual", name: "Ritual",
    description: "Ceremony, worship, performance, or formal observance happens here." },
  { id: "backdrop", name: "Backdrop",
    description: "Present as ground for the action without a function of its own." },
  { id: "unspecified", name: "Unspecified",
    description: "Present, role not recorded. The visit still counts as presence." },
];

export function settingRoleById(
  id: string,
): SettingVocabDef<SettingRole> | null {
  return SETTING_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** How the document is with the place in this visit. "Present" is
 *  the only mode where bodies are there; the rest invoke the place
 *  from elsewhere, which is a different structural move and is
 *  counted separately (invokedCount). */
export const SETTING_MODES = [
  "present", "remembered", "described", "imagined", "dreamed",
  "viewed-from-afar", "unspecified",
] as const;
export type SettingMode = (typeof SETTING_MODES)[number];

export const SETTING_MODE_DEFS: readonly SettingVocabDef<SettingMode>[] = [
  { id: "present", name: "Present",
    description: "The scene is physically there; the place surrounds the action." },
  { id: "remembered", name: "Remembered",
    description: "Recalled from elsewhere — the place as it was, or as it is kept." },
  { id: "described", name: "Described",
    description: "Told about by a character or document, not entered." },
  { id: "imagined", name: "Imagined",
    description: "Planned, feared, hoped for, or invented — not yet or never real." },
  { id: "dreamed", name: "Dreamed",
    description: "Entered in sleep or vision, on the dream's terms." },
  { id: "viewed-from-afar", name: "Viewed from afar",
    description: "Seen across distance — a skyline, a shore, a lit window." },
  { id: "unspecified", name: "Unspecified",
    description: "Present in the section, mode not recorded." },
];

export function settingModeById(
  id: string,
): SettingVocabDef<SettingMode> | null {
  return SETTING_MODE_DEFS.find((d) => d.id === id) ?? null;
}

/** Time of day in the visit, as tagged. A condition of the visit,
 *  not a timeline: this module never orders story time. */
export const SETTING_TIMES = [
  "dawn", "morning", "midday", "afternoon", "dusk", "evening",
  "night", "unspecified",
] as const;
export type SettingTime = (typeof SETTING_TIMES)[number];

export const SETTING_TIME_DEFS: readonly SettingVocabDef<SettingTime>[] = [
  { id: "dawn", name: "Dawn", description: "First light; the day not yet decided." },
  { id: "morning", name: "Morning", description: "Early day, work beginning." },
  { id: "midday", name: "Midday", description: "Full light, the day at its height." },
  { id: "afternoon", name: "Afternoon", description: "Late day, light slanting." },
  { id: "dusk", name: "Dusk", description: "Last light; the day closing." },
  { id: "evening", name: "Evening", description: "After dark, the day not yet put away." },
  { id: "night", name: "Night", description: "Deep dark; most of the world asleep or hidden." },
  { id: "unspecified", name: "Unspecified",
    description: "Time of day not recorded." },
];

export function settingTimeById(
  id: string,
): SettingVocabDef<SettingTime> | null {
  return SETTING_TIME_DEFS.find((d) => d.id === id) ?? null;
}

export type SettingDaypart = "day" | "twilight" | "night" | "unspecified";

/** Coarse grouping of a time tag for day/twilight/night balance.
 *  Dawn and dusk are twilight; evening counts as night-side. */
export function settingDaypartOf(time: SettingTime): SettingDaypart {
  switch (time) {
    case "morning": case "midday": case "afternoon": return "day";
    case "dawn": case "dusk": return "twilight";
    case "evening": case "night": return "night";
    default: return "unspecified";
  }
}

/** Season in the visit, as tagged. Dry/wet seasons sit beside the
 *  temperate four so a climate is not forced into someone else's
 *  calendar. */
export const SETTING_SEASONS = [
  "spring", "summer", "autumn", "winter", "dry-season",
  "wet-season", "unspecified",
] as const;
export type SettingSeason = (typeof SETTING_SEASONS)[number];

export const SETTING_SEASON_DEFS: readonly SettingVocabDef<SettingSeason>[] = [
  { id: "spring", name: "Spring", description: "Growth, thaw, beginning again." },
  { id: "summer", name: "Summer", description: "Heat, long light, full growth." },
  { id: "autumn", name: "Autumn", description: "Harvest, cooling, things put by." },
  { id: "winter", name: "Winter", description: "Cold, short light, endurance." },
  { id: "dry-season", name: "Dry season",
    description: "The rainless stretch; dust, waiting, low water." },
  { id: "wet-season", name: "Wet season",
    description: "The rains; flood, mud, everything growing at once." },
  { id: "unspecified", name: "Unspecified",
    description: "Season not recorded." },
];

export function settingSeasonById(
  id: string,
): SettingVocabDef<SettingSeason> | null {
  return SETTING_SEASON_DEFS.find((d) => d.id === id) ?? null;
}

/** Weather in the visit, as tagged — the place's conditions on the
 *  day, distinct from its condition over the story. */
export const SETTING_WEATHERS = [
  "clear", "overcast", "rain", "storm", "snow", "fog", "heat",
  "cold", "wind", "unspecified",
] as const;
export type SettingWeather = (typeof SETTING_WEATHERS)[number];

export const SETTING_WEATHER_DEFS: readonly SettingVocabDef<SettingWeather>[] = [
  { id: "clear", name: "Clear", description: "Open sky, nothing falling." },
  { id: "overcast", name: "Overcast", description: "Grey cover, light without sun." },
  { id: "rain", name: "Rain", description: "Rain falling, ground and clothes wet." },
  { id: "storm", name: "Storm",
    description: "Violent weather: thunder, gale, sea up, power out." },
  { id: "snow", name: "Snow", description: "Snow falling or lying; sound damped." },
  { id: "fog", name: "Fog", description: "Visibility cut; near things loom, far things vanish." },
  { id: "heat", name: "Heat", description: "Oppressive warmth; shade and water matter." },
  { id: "cold", name: "Cold", description: "Biting cold; breath shows, hands fail." },
  { id: "wind", name: "Wind", description: "Moving air as a presence: doors, dust, voices carried." },
  { id: "unspecified", name: "Unspecified",
    description: "Weather not recorded." },
];

export function settingWeatherById(
  id: string,
): SettingVocabDef<SettingWeather> | null {
  return SETTING_WEATHER_DEFS.find((d) => d.id === id) ?? null;
}

/** The place's physical state in this visit. The catalog order
 *  pristine…ruined is a wear ordering for trajectory reporting;
 *  "abandoned", "restored", and "transformed" carry no wear rank,
 *  because an abandoned house may be intact, a restored one is not
 *  the pristine one back again, and a transformed one is a new
 *  place wearing the old address. */
export const SETTING_CONDITIONS = [
  "pristine", "lived-in", "neglected", "damaged", "ruined",
  "abandoned", "restored", "transformed", "unspecified",
] as const;
export type SettingCondition = (typeof SETTING_CONDITIONS)[number];

export const SETTING_CONDITION_DEFS:
  readonly SettingVocabDef<SettingCondition>[] = [
  { id: "pristine", name: "Pristine",
    description: "New, kept, untouched — nothing has happened to it yet." },
  { id: "lived-in", name: "Lived-in",
    description: "Worn by use and loved or at least inhabited; marks of life." },
  { id: "neglected", name: "Neglected",
    description: "Unkept: peeling, overgrown, repairs deferred." },
  { id: "damaged", name: "Damaged",
    description: "Hurt by an event — fire, flood, fight, breakage — but standing." },
  { id: "ruined", name: "Ruined",
    description: "Broken past ordinary use; what remains is remains." },
  { id: "abandoned", name: "Abandoned",
    description: "Left empty by its people, whatever its physical state." },
  { id: "restored", name: "Restored",
    description: "Repaired or remade after damage, neglect, or ruin." },
  { id: "transformed", name: "Transformed",
    description: "Become a different place: rebuilt, repurposed, overtaken." },
  { id: "unspecified", name: "Unspecified",
    description: "Condition not recorded. The visit still counts as presence." },
];

export function settingConditionById(
  id: string,
): SettingVocabDef<SettingCondition> | null {
  return SETTING_CONDITION_DEFS.find((d) => d.id === id) ?? null;
}

const CONDITION_WEAR_RANKS: Partial<Record<SettingCondition, number>> = {
  pristine: 0, "lived-in": 1, neglected: 2, damaged: 3, ruined: 4,
};

/** Wear rank for trajectory reporting; null for abandoned /
 *  restored / transformed / unspecified, which sit outside the
 *  ordering. */
export function settingConditionWearRank(
  condition: SettingCondition,
): number | null {
  return CONDITION_WEAR_RANKS[condition] ?? null;
}

/** Senses a visit is tagged through. "Body" covers heat, balance,
 *  breath, and pressure — the place felt from inside the skin.
 *  Sensory coverage is reported, never required: a sight-only
 *  place may be exactly as intended. */
export const SETTING_SENSES = [
  "sight", "sound", "smell", "taste", "touch", "body",
] as const;
export type SettingSense = (typeof SETTING_SENSES)[number];

export const SETTING_SENSE_DEFS: readonly SettingVocabDef<SettingSense>[] = [
  { id: "sight", name: "Sight", description: "What the place looks like." },
  { id: "sound", name: "Sound", description: "What the place sounds like, or silences." },
  { id: "smell", name: "Smell", description: "What the place smells of." },
  { id: "taste", name: "Taste", description: "What is tasted here: food, air, water, dust." },
  { id: "touch", name: "Touch", description: "Surfaces, textures, what hands meet." },
  { id: "body", name: "Body",
    description: "Heat, cold, balance, breath, pressure — felt from inside." },
];

export function settingSenseById(
  id: string,
): SettingVocabDef<SettingSense> | null {
  return SETTING_SENSE_DEFS.find((d) => d.id === id) ?? null;
}

/** How much of the section the setting occupies, writer-judged. */
export type SettingProminence = 1 | 2 | 3;
export const SETTING_PROMINENCES: readonly SettingProminence[] = [1, 2, 3];

export const SETTING_PROMINENCE_DEFS: readonly {
  value: SettingProminence;
  name: string;
  description: string;
}[] = [
  { value: 1, name: "Mention",
    description: "A passing touch: a named street, a remembered room." },
  { value: 2, name: "Present",
    description: "A real thread in the section, alongside others." },
  { value: 3, name: "Foreground",
    description: "The section is substantially in and about this place." },
];

export function clampSettingProminence(
  raw: unknown,
): SettingProminence | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.max(1, Math.min(3, Math.round(raw))) as SettingProminence;
}

/** How hard the place itself pushes in this visit, 0 (pure ground)
 *  to 3 (the place acts — traps, expels, protects, decides); null
 *  when not tagged. Agency is the writer's judgment, never inferred
 *  from weather, condition, or role. */
export type SettingAgency = 0 | 1 | 2 | 3;
export const SETTING_AGENCY_DEFS: readonly {
  value: SettingAgency;
  name: string;
  description: string;
}[] = [
  { value: 0, name: "Backdrop",
    description: "Ground for the action; the place exerts nothing." },
  { value: 1, name: "Textured",
    description: "The place colours the scene — mood, detail, friction at the edges." },
  { value: 2, name: "Pressuring",
    description: "The place constrains choices: cold, crowds, locks, distance." },
  { value: 3, name: "Acting",
    description: "The place does things: traps, floods, hides, expels, protects." },
];

export function clampSettingAgency(raw: unknown): SettingAgency | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.max(0, Math.min(3, Math.round(raw))) as SettingAgency;
}

export const MAX_SETTINGS = 300;
export const MAX_SETTING_LINKS = 50;
export const MAX_SETTING_ALIASES = 24;
/** Default absence (in whole sections) before a reappearance counts
 *  as a return rather than a continuation. */
export const DEFAULT_SETTING_RETURN_ABSENT_SECTIONS = 2;
/** Default trailing absence (in whole sections) at or beyond which
 *  an active setting is also listed as dormant-at-end. */
export const DEFAULT_SETTING_DORMANT_TRAILING_SECTIONS = 3;

/* ------------------------------------------------------------------ */
/* Setting definitions                                                 */
/* ------------------------------------------------------------------ */

const cleanIdList = (raw: unknown, cap: number): string[] => {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const id = cleanId(item);
    if (id && !seen.has(id)) { seen.add(id); out.push(id); }
    if (out.length >= cap) break;
  }
  return out;
};

const cleanAliasList = (raw: unknown): string[] => {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const alias = cleanText(item, 120);
    const key = alias.toLowerCase();
    if (alias && !seen.has(key)) { seen.add(key); out.push(alias); }
    if (out.length >= MAX_SETTING_ALIASES) break;
  }
  return out;
};

/** The declared fields a setting may carry, in checklist order. */
export const SETTING_DECLARED_FIELDS = [
  "layout", "sensorySignature", "atmosphere", "history", "meaning",
  "constraints",
] as const;
export type SettingDeclaredField = (typeof SETTING_DECLARED_FIELDS)[number];

export interface StorySetting {
  id: string;
  /** The writer's name for this place ("the harbour house"). */
  name: string;
  kind: SettingKind;
  scale: SettingScale;
  access: SettingAccess;
  status: SettingStatus;
  /** Larger setting this one sits inside (kitchen → house → town);
   *  "" when top-level. Nesting is declared, never inferred from
   *  co-occurrence. */
  parentSettingId: string;
  /** Where it sits in the wider world, in the writer's words. */
  region: string;
  /** When it belongs to, in the writer's words ("before the war"). */
  era: string;
  /** How the space is arranged: rooms, routes, sightlines, exits. */
  layout: string;
  /** How the place is recognised by the senses, in the writer's words. */
  sensorySignature: string;
  /** The feeling the place carries before anything happens in it. */
  atmosphere: string;
  /** What happened here before the story, or what it used to be. */
  history: string;
  /** What the place means — to a character, a family, the story. */
  meaning: string;
  /** What the place physically allows or forbids: locks, tides,
   *  distances, who can be overheard where. A writer's note, not a
   *  worldDepth claim; nothing here checks it against canon. */
  constraints: string;
  /** Other names the place goes by; searched, never scanned for. */
  aliases: string[];
  /** Opaque links to codex entities this place is (or contains). */
  linkedEntityIds: string[];
  /** Opaque links to themeDepth themes this place carries. */
  linkedThemeIds: string[];
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  createdAt: number;
  updatedAt: number;
}

/** Normalized name key for duplicate detection ("The House" ~ " the  house "). */
export const settingNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

const cleanKind = (raw: unknown): SettingKind =>
  SETTING_KINDS.includes(raw as SettingKind)
    ? (raw as SettingKind) : "unspecified";
const cleanScale = (raw: unknown): SettingScale =>
  SETTING_SCALES.includes(raw as SettingScale)
    ? (raw as SettingScale) : "unspecified";
const cleanAccess = (raw: unknown): SettingAccess =>
  SETTING_ACCESSES.includes(raw as SettingAccess)
    ? (raw as SettingAccess) : "unspecified";
const cleanStatus = (raw: unknown): SettingStatus =>
  SETTING_STATUSES.includes(raw as SettingStatus)
    ? (raw as SettingStatus) : "active";

/** Sanitize untrusted data. Null = unusable (no id, or no name —
 *  nothing to show). Unknown kind/scale/access become "unspecified"
 *  and unknown status "active": the declaration is the writer's
 *  signal, so a partial setting is kept, not dropped. A setting
 *  naming itself as its own parent has the parent cleared; longer
 *  cycles are left for the analysis to report, since repairing them
 *  would guess at intent. */
export function sanitizeStorySetting(raw: unknown): StorySetting | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 160);
  if (!id || !name) return null;
  const parentSettingId = cleanId(raw.parentSettingId);
  return {
    id,
    name,
    kind: cleanKind(raw.kind),
    scale: cleanScale(raw.scale),
    access: cleanAccess(raw.access),
    status: cleanStatus(raw.status),
    parentSettingId: parentSettingId === id ? "" : parentSettingId,
    region: cleanText(raw.region, 200),
    era: cleanText(raw.era, 200),
    layout: cleanText(raw.layout, 600),
    sensorySignature: cleanText(raw.sensorySignature, 600),
    atmosphere: cleanText(raw.atmosphere, 600),
    history: cleanText(raw.history, 600),
    meaning: cleanText(raw.meaning, 600),
    constraints: cleanText(raw.constraints, 600),
    aliases: cleanAliasList(raw.aliases),
    linkedEntityIds: cleanIdList(raw.linkedEntityIds, MAX_SETTING_LINKS),
    linkedThemeIds: cleanIdList(raw.linkedThemeIds, MAX_SETTING_LINKS),
    colorToken: cleanText(raw.colorToken, 40),
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; duplicate ids keep the later record. Capped. */
export function sanitizeStorySettings(raw: unknown): StorySetting[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, StorySetting>();
  for (const item of raw) {
    const setting = sanitizeStorySetting(item);
    if (setting) byId.set(setting.id, setting);
  }
  return [...byId.values()].slice(0, MAX_SETTINGS);
}

/** Insert or replace a setting by id. Pure; invalid input is a
 *  no-op, as is adding beyond MAX_SETTINGS. */
export function upsertStorySetting(
  settings: readonly StorySetting[],
  raw: unknown,
): { ok: boolean; settings: StorySetting[] } {
  const setting = sanitizeStorySetting(raw);
  if (!setting) return { ok: false, settings: [...settings] };
  const rest = settings.filter((s) => s.id !== setting.id);
  if (rest.length >= MAX_SETTINGS) {
    return { ok: false, settings: [...settings] };
  }
  return { ok: true, settings: [...rest, setting] };
}

/** Remove a definition. Its visits are not touched here — prune them
 *  with pruneSettingVisits so the removal count stays visible.
 *  Children keep their parentSettingId and surface as orphans. */
export function removeStorySetting(
  settings: readonly StorySetting[],
  settingId: string,
): StorySetting[] {
  return settings.filter((s) => s.id !== settingId);
}

export function storySettingById(
  settings: readonly StorySetting[],
  settingId: string,
): StorySetting | null {
  return settings.find((s) => s.id === settingId) ?? null;
}

/** Which declared fields carry text, and which are still blank.
 *  A checklist for the writer's own eye — blank is allowed. */
export function settingDeclaredFields(setting: StorySetting): {
  present: SettingDeclaredField[];
  missing: SettingDeclaredField[];
  /** present / 6, rounded to 4 places. */
  completeness: number;
} {
  const values: Record<SettingDeclaredField, string> = {
    layout: setting.layout,
    sensorySignature: setting.sensorySignature,
    atmosphere: setting.atmosphere,
    history: setting.history,
    meaning: setting.meaning,
    constraints: setting.constraints,
  };
  const present = SETTING_DECLARED_FIELDS.filter(
    (f) => values[f].length > 0);
  const missing = SETTING_DECLARED_FIELDS.filter(
    (f) => values[f].length === 0);
  return {
    present: [...present],
    missing: [...missing],
    completeness: share(present.length, SETTING_DECLARED_FIELDS.length),
  };
}

/** Substring search over name, aliases, region, era, and the
 *  declared fields, case-insensitive. Empty query returns every
 *  setting, in input order. */
export function searchStorySettings(
  settings: readonly StorySetting[],
  query: string,
): StorySetting[] {
  const q = query.replace(/\s+/g, " ").trim().toLowerCase();
  if (!q) return [...settings];
  return settings.filter((setting) => [
    setting.name, ...setting.aliases, setting.region, setting.era,
    setting.layout, setting.sensorySignature, setting.atmosphere,
    setting.history, setting.meaning, setting.constraints,
  ].some((field) => field.toLowerCase().includes(q)));
}

/* ------------------------------------------------------------------ */
/* Sections in document order                                          */
/* ------------------------------------------------------------------ */

export interface SettingSectionRef {
  id: string;
  title: string;
  /** Chapter/group the section belongs to; "" when ungrouped. */
  chapterId: string;
  /** Open kind vocabulary ("scene", "chapter", "verse", …). */
  kind: string;
  /** Word count when known; null when not supplied. Word share is
   *  reported only when every section carries one. */
  wordCount: number | null;
}

export function sanitizeSettingSection(
  raw: unknown,
): SettingSectionRef | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  if (!id) return null;
  return {
    id,
    title: cleanText(raw.title, 200),
    chapterId: cleanId(raw.chapterId),
    kind: cleanText(raw.kind, 60),
    wordCount: cleanCount(raw.wordCount, 10_000_000),
  };
}

export interface SanitizedSettingSections {
  sections: SettingSectionRef[];
  /** Ids that appeared more than once; the first occurrence is kept,
   *  because document order is positional. */
  duplicateIds: string[];
  /** Entries dropped as unusable (no id). */
  dropped: number;
}

export function sanitizeSettingSections(
  raw: unknown,
): SanitizedSettingSections {
  if (!Array.isArray(raw)) {
    return { sections: [], duplicateIds: [], dropped: 0 };
  }
  const sections: SettingSectionRef[] = [];
  const seen = new Set<string>();
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeSettingSection(item);
    if (!section) { dropped++; continue; }
    if (seen.has(section.id)) {
      if (!duplicateIds.includes(section.id)) duplicateIds.push(section.id);
      continue;
    }
    seen.add(section.id);
    sections.push(section);
  }
  return { sections, duplicateIds, dropped };
}

/** Structural view of a story section, so the coordinator can pass
 *  sections straight in without this module importing tree.ts. */
export interface SettingSectionSource {
  id: string;
  title?: string;
  chapterId?: string | null;
  kind?: string;
}

export function settingSectionsFromSections(
  sections: readonly SettingSectionSource[],
  wordCounts: Readonly<Record<string, number>> = {},
): SettingSectionRef[] {
  return sanitizeSettingSections(sections.map((section) => ({
    id: section.id,
    title: section.title ?? "",
    chapterId: section.chapterId ?? "",
    kind: section.kind ?? "",
    wordCount: wordCounts[section.id] ?? null,
  }))).sections;
}

/* ------------------------------------------------------------------ */
/* Setting visits (writer-tagged, one per setting per section)         */
/* ------------------------------------------------------------------ */

export interface SettingVisit {
  settingId: string;
  sectionId: string;
  role: SettingRole;
  mode: SettingMode;
  timeOfDay: SettingTime;
  season: SettingSeason;
  weather: SettingWeather;
  condition: SettingCondition;
  prominence: SettingProminence;
  /** How hard the place pushes here, 0–3. Null = not tagged. */
  agency: SettingAgency | null;
  /** Senses this visit is tagged through, in catalog order. */
  senses: SettingSense[];
  /** Writer note ("she comes back to find the locks changed"). */
  note: string;
  /** Optional evidence excerpt the writer pinned to the visit.
   *  Stored as given (whitespace-collapsed); never searched or scored. */
  evidence: string;
  updatedAt: number;
}

const cleanRole = (raw: unknown): SettingRole =>
  SETTING_ROLES.includes(raw as SettingRole)
    ? (raw as SettingRole) : "unspecified";
const cleanMode = (raw: unknown): SettingMode =>
  SETTING_MODES.includes(raw as SettingMode)
    ? (raw as SettingMode) : "unspecified";
const cleanTime = (raw: unknown): SettingTime =>
  SETTING_TIMES.includes(raw as SettingTime)
    ? (raw as SettingTime) : "unspecified";
const cleanSeason = (raw: unknown): SettingSeason =>
  SETTING_SEASONS.includes(raw as SettingSeason)
    ? (raw as SettingSeason) : "unspecified";
const cleanWeather = (raw: unknown): SettingWeather =>
  SETTING_WEATHERS.includes(raw as SettingWeather)
    ? (raw as SettingWeather) : "unspecified";
const cleanCondition = (raw: unknown): SettingCondition =>
  SETTING_CONDITIONS.includes(raw as SettingCondition)
    ? (raw as SettingCondition) : "unspecified";

/** Senses from untrusted data: catalog members only, deduped, in
 *  catalog order so two tags of the same set compare equal. */
export function sanitizeSettingSenses(raw: unknown): SettingSense[] {
  if (!Array.isArray(raw)) return [];
  const present = new Set(
    raw.filter((s): s is SettingSense =>
      SETTING_SENSES.includes(s as SettingSense)));
  return SETTING_SENSES.filter((sense) => present.has(sense));
}

/** Sanitize untrusted data. Null = unusable (no setting or
 *  section). Unknown vocabularies become "unspecified", a missing
 *  prominence becomes 2, and agency clamps or stays null: the
 *  visit's existence is the writer's signal, so a partial visit is
 *  kept rather than dropped. */
export function sanitizeSettingVisit(raw: unknown): SettingVisit | null {
  if (!isRecord(raw)) return null;
  const settingId = cleanId(raw.settingId);
  const sectionId = cleanId(raw.sectionId);
  if (!settingId || !sectionId) return null;
  return {
    settingId,
    sectionId,
    role: cleanRole(raw.role),
    mode: cleanMode(raw.mode),
    timeOfDay: cleanTime(raw.timeOfDay),
    season: cleanSeason(raw.season),
    weather: cleanWeather(raw.weather),
    condition: cleanCondition(raw.condition),
    prominence: clampSettingProminence(raw.prominence) ?? 2,
    agency: clampSettingAgency(raw.agency),
    senses: sanitizeSettingSenses(raw.senses),
    note: cleanText(raw.note, 280),
    evidence: cleanText(raw.evidence, 500),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const settingVisitKey = (
  visit: Pick<SettingVisit, "settingId" | "sectionId">,
): string => `${visit.settingId}|${visit.sectionId}`;

/** Sanitize a list; one visit per setting+section, later record
 *  wins (it is the more recent edit). Order follows first
 *  appearance. */
export function sanitizeSettingVisits(raw: unknown): SettingVisit[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, SettingVisit>();
  for (const item of raw) {
    const visit = sanitizeSettingVisit(item);
    if (visit) byKey.set(settingVisitKey(visit), visit);
  }
  return [...byKey.values()];
}

/** Insert or replace one visit. Pure; invalid input is a no-op. */
export function upsertSettingVisit(
  visits: readonly SettingVisit[],
  raw: unknown,
): { ok: boolean; visits: SettingVisit[] } {
  const visit = sanitizeSettingVisit(raw);
  if (!visit) return { ok: false, visits: [...visits] };
  const rest = visits.filter(
    (v) => settingVisitKey(v) !== settingVisitKey(visit));
  return { ok: true, visits: [...rest, visit] };
}

export function removeSettingVisit(
  visits: readonly SettingVisit[],
  settingId: string,
  sectionId: string,
): SettingVisit[] {
  return visits.filter(
    (v) => !(v.settingId === settingId && v.sectionId === sectionId));
}

/** The writer's visit for one setting in one section, or null. */
export function settingVisitFor(
  visits: readonly SettingVisit[],
  settingId: string,
  sectionId: string,
): SettingVisit | null {
  return visits.find(
    (v) => v.settingId === settingId && v.sectionId === sectionId) ?? null;
}

export function settingVisitsForSetting(
  visits: readonly SettingVisit[],
  settingId: string,
): SettingVisit[] {
  return visits.filter((v) => v.settingId === settingId);
}

export function settingVisitsForSection(
  visits: readonly SettingVisit[],
  sectionId: string,
): SettingVisit[] {
  return visits.filter((v) => v.sectionId === sectionId);
}

export interface PrunedSettingVisits {
  visits: SettingVisit[];
  pruned: number;
  /** Pruned because the setting no longer exists. */
  orphanSettingCount: number;
  /** Pruned because the section no longer exists. A visit missing
   *  both counts once, under orphanSettingCount. */
  orphanSectionCount: number;
}

/** Drop visits pointing at deleted settings/sections; reports counts. */
export function pruneSettingVisits(
  visits: readonly SettingVisit[],
  settingIds: readonly string[],
  sectionIds: readonly string[],
): PrunedSettingVisits {
  const settings = new Set(settingIds);
  const sections = new Set(sectionIds);
  const kept: SettingVisit[] = [];
  let orphanSettingCount = 0;
  let orphanSectionCount = 0;
  for (const visit of visits) {
    if (!settings.has(visit.settingId)) { orphanSettingCount++; continue; }
    if (!sections.has(visit.sectionId)) { orphanSectionCount++; continue; }
    kept.push(visit);
  }
  return {
    visits: kept,
    pruned: visits.length - kept.length,
    orphanSettingCount,
    orphanSectionCount,
  };
}

/* ------------------------------------------------------------------ */
/* Presence shape and condition shape (descriptive catalogs)           */
/* ------------------------------------------------------------------ */

export type SettingPresenceShape =
  | "absent" | "single" | "bookended" | "sustained" | "early"
  | "late" | "clustered" | "intermittent";

export const SETTING_PRESENCE_SHAPES:
  readonly SettingVocabDef<SettingPresenceShape>[] = [
  { id: "absent", name: "Absent",
    description: "Declared, but tagged in no section." },
  { id: "single", name: "Single",
    description: "Tagged in exactly one section." },
  { id: "bookended", name: "Bookended",
    description: "Present in the opening and closing thirds, absent from the middle." },
  { id: "sustained", name: "Sustained",
    description: "Tagged in at least 70% of sections." },
  { id: "early", name: "Early",
    description: "Last tagged within the opening third of the document." },
  { id: "late", name: "Late",
    description: "First tagged within the closing third of the document." },
  { id: "clustered", name: "Clustered",
    description: "A dense run covering at most half the document." },
  { id: "intermittent", name: "Intermittent",
    description: "Returns across the document with gaps between appearances." },
];

export function settingPresenceShapeById(
  id: string,
): SettingVocabDef<SettingPresenceShape> | null {
  return SETTING_PRESENCE_SHAPES.find((d) => d.id === id) ?? null;
}

export type SettingSegmentId = "opening" | "middle" | "closing";
export const SETTING_SEGMENTS: readonly SettingSegmentId[] = [
  "opening", "middle", "closing",
];

/** Which third of the document a section index falls in, by count. */
export const settingSegmentOf = (
  index: number,
  sectionCount: number,
): 0 | 1 | 2 => {
  if (sectionCount <= 0) return 0;
  const seg = Math.floor((index / sectionCount) * 3);
  return (seg < 0 ? 0 : seg > 2 ? 2 : seg) as 0 | 1 | 2;
};

/** Classify where a setting is tagged. Thresholds, in order:
 *  absent (none), single (one), bookended (opening+closing thirds,
 *  no middle), sustained (>= 70% of sections), early (last tag in
 *  the opening third by position), late (first tag in the closing
 *  third), clustered (density >= 75% within a span of at most half
 *  the document), otherwise intermittent. */
export function classifySettingPresenceShape(
  presentIndexes: readonly number[],
  sectionCount: number,
): SettingPresenceShape {
  const present = [...new Set(presentIndexes)]
    .filter((i) => i >= 0 && i < sectionCount)
    .sort((a, b) => a - b);
  if (present.length === 0 || sectionCount <= 0) return "absent";
  if (present.length === 1) return "single";
  const segments = new Set(
    present.map((i) => settingSegmentOf(i, sectionCount)));
  if (segments.has(0) && segments.has(2) && !segments.has(1)) {
    return "bookended";
  }
  if (present.length / sectionCount >= 0.7) return "sustained";
  const firstPos = positionOf(present[0], sectionCount);
  const lastPos = positionOf(present[present.length - 1], sectionCount);
  if (lastPos <= 1 / 3) return "early";
  if (firstPos >= 2 / 3) return "late";
  const span = present[present.length - 1] - present[0] + 1;
  if (present.length / span >= 0.75 && span <= sectionCount / 2) {
    return "clustered";
  }
  return "intermittent";
}

export type SettingConditionShape =
  | "untracked" | "single-point" | "steady" | "wearing"
  | "recovering" | "worn-and-mended" | "mended-and-worn"
  | "oscillating" | "returning";

export const SETTING_CONDITION_SHAPES:
  readonly SettingVocabDef<SettingConditionShape>[] = [
  { id: "untracked", name: "Untracked",
    description: "No visit carries a wear-ranked condition." },
  { id: "single-point", name: "Single point",
    description: "Exactly one visit carries a wear-ranked condition." },
  { id: "steady", name: "Steady",
    description: "Wear rank never moves between ranked visits." },
  { id: "wearing", name: "Wearing",
    description: "Ends more worn than it began, without a material recovery." },
  { id: "recovering", name: "Recovering",
    description: "Ends less worn than it began, without a material relapse." },
  { id: "worn-and-mended", name: "Worn and mended",
    description: "The most worn point is interior; both ends sit below it." },
  { id: "mended-and-worn", name: "Mended and worn",
    description: "The least worn point is interior; both ends sit above it." },
  { id: "oscillating", name: "Oscillating",
    description: "Wear direction reverses at least three times — damage, repair, damage, repair." },
  { id: "returning", name: "Returning",
    description: "Wear moves, then ends back at the rank it began." },
];

export function settingConditionShapeById(
  id: string,
): SettingVocabDef<SettingConditionShape> | null {
  return SETTING_CONDITION_SHAPES.find((d) => d.id === id) ?? null;
}

/** Sign reversals between consecutive wear-rank steps. Level steps
 *  neither count nor reset the direction. Ranks are integers, so
 *  any nonzero step is material. */
export function settingWearDirectionChanges(
  wearRanks: readonly number[],
): number {
  let changes = 0;
  let lastSign = 0;
  for (let i = 1; i < wearRanks.length; i++) {
    const step = wearRanks[i] - wearRanks[i - 1];
    if (step === 0) continue;
    const sign = step > 0 ? 1 : -1;
    if (lastSign !== 0 && sign !== lastSign) changes++;
    lastSign = sign;
  }
  return changes;
}

/** Classify a wear trajectory (wear-ranked visits in document
 *  order; unranked conditions are excluded by the caller). */
export function classifySettingConditionShape(
  wearRanks: readonly number[],
): SettingConditionShape {
  if (wearRanks.length === 0) return "untracked";
  if (wearRanks.length === 1) return "single-point";
  const min = Math.min(...wearRanks);
  const max = Math.max(...wearRanks);
  if (max === min) return "steady";
  if (settingWearDirectionChanges(wearRanks) >= 3) return "oscillating";
  const first = wearRanks[0];
  const last = wearRanks[wearRanks.length - 1];
  // Ending back at the starting rank is its own shape, ahead of the
  // interior peak/valley readings it would otherwise also satisfy.
  if (last === first) return "returning";
  const interior = wearRanks.slice(1, -1);
  if (interior.length > 0) {
    const innerMin = Math.min(...interior);
    const innerMax = Math.max(...interior);
    if (first - innerMin > 0 && last - innerMin > 0) {
      return "mended-and-worn";
    }
    if (innerMax - first > 0 && innerMax - last > 0) {
      return "worn-and-mended";
    }
  }
  return last > first ? "wearing" : "recovering";
}

/* ------------------------------------------------------------------ */
/* Per-setting track derivations                                       */
/* ------------------------------------------------------------------ */

export interface SettingReturn {
  sectionId: string;
  sectionIndex: number;
  /** Whole untagged sections immediately before this return. */
  absentSections: number;
}

export interface SettingRun {
  startSectionId: string;
  endSectionId: string;
  startIndex: number;
  endIndex: number;
  length: number;
}

export interface SettingSegmentProfile {
  segment: SettingSegmentId;
  sectionCount: number;
  taggedCount: number;
  /** taggedCount / sectionCount in this segment. */
  density: number;
  meanAgency: number | null;
  maxAgency: number | null;
}

export interface SettingConditionPoint {
  sectionId: string;
  sectionIndex: number;
  condition: SettingCondition;
  /** Wear rank, or null for abandoned/restored/transformed. */
  wearRank: number | null;
}

export interface SettingConditionChange {
  fromSectionId: string;
  toSectionId: string;
  fromCondition: SettingCondition;
  toCondition: SettingCondition;
}

/** How the place is left at its last visit, from that visit's
 *  condition: "open" covers every other recorded or unrecorded
 *  state — the place simply stands as last seen. */
export type SettingEnding =
  | "untagged" | "ruined" | "abandoned" | "restored"
  | "transformed" | "open";

export interface SettingTrack {
  settingId: string;
  name: string;
  kind: SettingKind;
  scale: SettingScale;
  access: SettingAccess;
  status: SettingStatus;
  parentSettingId: string;
  declaredPresent: SettingDeclaredField[];
  declaredMissing: SettingDeclaredField[];
  declaredCompleteness: number;
  visitCount: number;
  taggedSectionIds: string[];
  taggedIndexes: number[];
  /** visitCount / sectionCount. */
  spread: number;
  /** Share of document words in tagged sections; null unless every
   *  section carries a word count and the total is positive. */
  wordShare: number | null;
  presenceShape: SettingPresenceShape;
  firstSectionId: string | null;
  lastSectionId: string | null;
  firstPosition: number | null;
  lastPosition: number | null;
  /** Sections before the first tag / after the last tag. */
  leadingAbsence: number;
  trailingAbsence: number;
  /** Longest stretch of untagged sections between two tags. */
  longestGap: number;
  returns: SettingReturn[];
  runs: SettingRun[];
  longestRun: number;
  segments: SettingSegmentProfile[];
  roleMix: SettingMixEntry<SettingRole>[];
  modeMix: SettingMixEntry<SettingMode>[];
  timeMix: SettingMixEntry<SettingTime>[];
  seasonMix: SettingMixEntry<SettingSeason>[];
  weatherMix: SettingMixEntry<SettingWeather>[];
  conditionMix: SettingMixEntry<SettingCondition>[];
  prominenceMix: { value: SettingProminence; count: number; share: number }[];
  foregroundCount: number;
  /** Visits where bodies are there (mode "present"). */
  presentCount: number;
  /** Visits invoking the place from elsewhere (remembered,
   *  described, imagined, dreamed, viewed-from-afar). */
  invokedCount: number;
  /** Distinct recorded roles / weathers / seasons / times. */
  roleVariety: number;
  weatherVariety: number;
  seasonVariety: number;
  timeVariety: number;
  /** Day / twilight / night visit counts (unspecified excluded). */
  dayCount: number;
  twilightCount: number;
  nightCount: number;
  /** nightCount / timed visits; null when no visit records a time. */
  nightShare: number | null;
  /** Per-sense visit counts; share is of visits, so shares can sum
   *  past 1 — a visit is usually sensed several ways at once. */
  senseMix: SettingMixEntry<SettingSense>[];
  sensesCovered: SettingSense[];
  missingSenses: SettingSense[];
  /** sensesCovered / 6. */
  sensoryBreadth: number;
  meanSensesPerVisit: number | null;
  /** Visits tagged through sight alone. */
  sightOnlyCount: number;
  /** Visits with no senses tagged. */
  noSenseCount: number;
  agencyTaggedCount: number;
  meanAgency: number | null;
  maxAgency: SettingAgency | null;
  /** Visits where the place pressures or acts (agency >= 2). */
  pressuringCount: number;
  /** Visits where the place acts (agency 3). */
  actingCount: number;
  conditionPoints: SettingConditionPoint[];
  conditionShape: SettingConditionShape;
  /** Consecutive recorded-condition changes, unspecified skipped. */
  conditionChanges: SettingConditionChange[];
  firstCondition: SettingCondition | null;
  lastCondition: SettingCondition | null;
  /** last - first wear rank; null with fewer than two ranked points. */
  wearDelta: number | null;
  /** Most worn ranked condition reached, first visit at that rank. */
  peakWearCondition: SettingCondition | null;
  peakWearSectionIds: string[];
  wearDirectionChanges: number;
  restoredCount: number;
  transformedCount: number;
  ruinedCount: number;
  abandonedCount: number;
  ending: SettingEnding;
}

export interface AnalyzeSettingsOptions {
  returnAbsentSections?: number;
  dormantTrailingSections?: number;
}

const cleanOption = (
  raw: number | undefined,
  fallback: number,
  min: number,
): number =>
  typeof raw === "number" && Number.isFinite(raw) && raw >= min
    ? raw : fallback;

interface TrackVisit {
  visit: SettingVisit;
  index: number;
}

const meanOf = (values: readonly number[]): number | null =>
  values.length
    ? round2(values.reduce((a, v) => a + v, 0) / values.length)
    : null;

const buildTrack = (
  setting: StorySetting,
  visits: readonly TrackVisit[],
  sections: readonly SettingSectionRef[],
  returnAbsent: number,
): SettingTrack => {
  const sectionCount = sections.length;
  const indexes = visits.map((v) => v.index);
  const declared = settingDeclaredFields(setting);

  const totalWords = sections.reduce(
    (sum, s) => sum + (s.wordCount ?? 0), 0);
  const wordShare = sectionCount > 0
    && sections.every((s) => s.wordCount !== null) && totalWords > 0
    ? share(
      indexes.reduce((sum, i) => sum + (sections[i].wordCount ?? 0), 0),
      totalWords)
    : null;

  const returns: SettingReturn[] = [];
  let longestGap = 0;
  for (let i = 1; i < indexes.length; i++) {
    const absent = indexes[i] - indexes[i - 1] - 1;
    longestGap = Math.max(longestGap, absent);
    if (absent >= returnAbsent) {
      returns.push({
        sectionId: sections[indexes[i]].id,
        sectionIndex: indexes[i],
        absentSections: absent,
      });
    }
  }

  const runs: SettingRun[] = [];
  for (const index of indexes) {
    const last = runs[runs.length - 1];
    if (last && index === last.endIndex + 1) {
      last.endIndex = index;
      last.endSectionId = sections[index].id;
      last.length++;
    } else {
      runs.push({
        startSectionId: sections[index].id,
        endSectionId: sections[index].id,
        startIndex: index,
        endIndex: index,
        length: 1,
      });
    }
  }

  const segments: SettingSegmentProfile[] = SETTING_SEGMENTS.map(
    (segment, seg) => {
      const inSegment = sections.filter(
        (_, i) => settingSegmentOf(i, sectionCount) === seg);
      const tagged = visits.filter(
        (v) => settingSegmentOf(v.index, sectionCount) === seg);
      const agencies = tagged
        .map((v) => v.visit.agency)
        .filter((a): a is SettingAgency => a !== null);
      return {
        segment,
        sectionCount: inSegment.length,
        taggedCount: tagged.length,
        density: share(tagged.length, inSegment.length),
        meanAgency: meanOf(agencies),
        maxAgency: agencies.length
          ? (Math.max(...agencies) as SettingAgency) : null,
      };
    });

  const raw = visits.map((v) => v.visit);
  const variety = <T extends string>(values: readonly T[]): number =>
    new Set(values.filter((v) => v !== "unspecified")).size;

  let dayCount = 0;
  let twilightCount = 0;
  let nightCount = 0;
  for (const visit of raw) {
    const daypart = settingDaypartOf(visit.timeOfDay);
    if (daypart === "day") dayCount++;
    else if (daypart === "twilight") twilightCount++;
    else if (daypart === "night") nightCount++;
  }
  const timedCount = dayCount + twilightCount + nightCount;

  const senseCounts = new Map<SettingSense, number>();
  for (const visit of raw) {
    for (const sense of visit.senses) {
      senseCounts.set(sense, (senseCounts.get(sense) ?? 0) + 1);
    }
  }
  const sensesCovered = SETTING_SENSES.filter(
    (sense) => (senseCounts.get(sense) ?? 0) > 0);

  const agencies = raw
    .map((v) => v.agency)
    .filter((a): a is SettingAgency => a !== null);

  const conditionPoints: SettingConditionPoint[] = visits
    .filter((v) => v.visit.condition !== "unspecified")
    .map((v) => ({
      sectionId: v.visit.sectionId,
      sectionIndex: v.index,
      condition: v.visit.condition,
      wearRank: settingConditionWearRank(v.visit.condition),
    }));
  const conditionChanges: SettingConditionChange[] = [];
  for (let i = 1; i < conditionPoints.length; i++) {
    if (conditionPoints[i].condition !== conditionPoints[i - 1].condition) {
      conditionChanges.push({
        fromSectionId: conditionPoints[i - 1].sectionId,
        toSectionId: conditionPoints[i].sectionId,
        fromCondition: conditionPoints[i - 1].condition,
        toCondition: conditionPoints[i].condition,
      });
    }
  }
  const ranked = conditionPoints.filter(
    (p): p is SettingConditionPoint & { wearRank: number } =>
      p.wearRank !== null);
  const wearRanks = ranked.map((p) => p.wearRank);
  const peakWear = wearRanks.length ? Math.max(...wearRanks) : null;
  const lastVisitCondition = raw.length
    ? raw[raw.length - 1].condition : null;
  const ending: SettingEnding = raw.length === 0 ? "untagged"
    : lastVisitCondition === "ruined" ? "ruined"
    : lastVisitCondition === "abandoned" ? "abandoned"
    : lastVisitCondition === "restored" ? "restored"
    : lastVisitCondition === "transformed" ? "transformed"
    : "open";

  return {
    settingId: setting.id,
    name: setting.name,
    kind: setting.kind,
    scale: setting.scale,
    access: setting.access,
    status: setting.status,
    parentSettingId: setting.parentSettingId,
    declaredPresent: declared.present,
    declaredMissing: declared.missing,
    declaredCompleteness: declared.completeness,
    visitCount: visits.length,
    taggedSectionIds: raw.map((v) => v.sectionId),
    taggedIndexes: indexes,
    spread: share(visits.length, sectionCount),
    wordShare,
    presenceShape: classifySettingPresenceShape(indexes, sectionCount),
    firstSectionId: raw.length ? raw[0].sectionId : null,
    lastSectionId: raw.length ? raw[raw.length - 1].sectionId : null,
    firstPosition: indexes.length
      ? positionOf(indexes[0], sectionCount) : null,
    lastPosition: indexes.length
      ? positionOf(indexes[indexes.length - 1], sectionCount) : null,
    leadingAbsence: indexes.length ? indexes[0] : sectionCount,
    trailingAbsence: indexes.length
      ? sectionCount - 1 - indexes[indexes.length - 1] : sectionCount,
    longestGap,
    returns,
    runs,
    longestRun: runs.reduce((m, r) => Math.max(m, r.length), 0),
    segments,
    roleMix: mixOf(raw.map((v) => v.role), SETTING_ROLES),
    modeMix: mixOf(raw.map((v) => v.mode), SETTING_MODES),
    timeMix: mixOf(raw.map((v) => v.timeOfDay), SETTING_TIMES),
    seasonMix: mixOf(raw.map((v) => v.season), SETTING_SEASONS),
    weatherMix: mixOf(raw.map((v) => v.weather), SETTING_WEATHERS),
    conditionMix: mixOf(raw.map((v) => v.condition), SETTING_CONDITIONS),
    prominenceMix: SETTING_PROMINENCES
      .map((value) => ({
        value,
        count: raw.filter((v) => v.prominence === value).length,
        share: share(
          raw.filter((v) => v.prominence === value).length, raw.length),
      }))
      .filter((entry) => entry.count > 0),
    foregroundCount: raw.filter((v) => v.prominence === 3).length,
    presentCount: raw.filter((v) => v.mode === "present").length,
    invokedCount: raw.filter(
      (v) => v.mode !== "present" && v.mode !== "unspecified").length,
    roleVariety: variety(raw.map((v) => v.role)),
    weatherVariety: variety(raw.map((v) => v.weather)),
    seasonVariety: variety(raw.map((v) => v.season)),
    timeVariety: variety(raw.map((v) => v.timeOfDay)),
    dayCount,
    twilightCount,
    nightCount,
    nightShare: timedCount > 0 ? share(nightCount, timedCount) : null,
    senseMix: sensesCovered.map((sense) => ({
      id: sense,
      count: senseCounts.get(sense) as number,
      share: share(senseCounts.get(sense) as number, raw.length),
    })),
    sensesCovered: [...sensesCovered],
    missingSenses: SETTING_SENSES.filter(
      (sense) => !sensesCovered.includes(sense)),
    sensoryBreadth: share(sensesCovered.length, SETTING_SENSES.length),
    meanSensesPerVisit: raw.length
      ? round2(
        raw.reduce((sum, v) => sum + v.senses.length, 0) / raw.length)
      : null,
    sightOnlyCount: raw.filter(
      (v) => v.senses.length === 1 && v.senses[0] === "sight").length,
    noSenseCount: raw.filter((v) => v.senses.length === 0).length,
    agencyTaggedCount: agencies.length,
    meanAgency: meanOf(agencies),
    maxAgency: agencies.length
      ? (Math.max(...agencies) as SettingAgency) : null,
    pressuringCount: agencies.filter((a) => a >= 2).length,
    actingCount: agencies.filter((a) => a === 3).length,
    conditionPoints,
    conditionShape: classifySettingConditionShape(wearRanks),
    conditionChanges,
    firstCondition: conditionPoints.length
      ? conditionPoints[0].condition : null,
    lastCondition: conditionPoints.length
      ? conditionPoints[conditionPoints.length - 1].condition : null,
    wearDelta: wearRanks.length >= 2
      ? wearRanks[wearRanks.length - 1] - wearRanks[0] : null,
    peakWearCondition: peakWear === null ? null
      : (ranked.find((p) => p.wearRank === peakWear)?.condition ?? null),
    peakWearSectionIds: peakWear === null ? []
      : ranked.filter((p) => p.wearRank === peakWear)
        .map((p) => p.sectionId),
    wearDirectionChanges: settingWearDirectionChanges(wearRanks),
    restoredCount: raw.filter((v) => v.condition === "restored").length,
    transformedCount:
      raw.filter((v) => v.condition === "transformed").length,
    ruinedCount: raw.filter((v) => v.condition === "ruined").length,
    abandonedCount: raw.filter((v) => v.condition === "abandoned").length,
    ending,
  };
};

/* ------------------------------------------------------------------ */
/* Cross-setting derivations                                           */
/* ------------------------------------------------------------------ */

export interface SettingSectionProfile {
  sectionId: string;
  sectionIndex: number;
  title: string;
  chapterId: string;
  kind: string;
  /** Settings tagged here, in definition order. */
  settingIds: string[];
  visitCount: number;
  /** Highest-prominence setting here; ties break by definition
   *  order and set primaryTie. Null when untagged. */
  primarySettingId: string | null;
  primaryTie: boolean;
  foregroundCount: number;
  meanAgency: number | null;
  maxAgency: number | null;
  rolesPresent: SettingRole[];
  modesPresent: SettingMode[];
  /** Union of senses tagged here, in catalog order. */
  sensesPresent: SettingSense[];
}

export interface SettingPrimaryStep {
  sectionId: string;
  sectionIndex: number;
  settingId: string;
}

export interface SettingTransition {
  fromSettingId: string;
  toSettingId: string;
  /** Adjacent-section moves from one primary setting to the other. */
  count: number;
  /** Section first arrived at by this move. */
  firstSectionId: string;
}

export interface SettingStay {
  settingId: string;
  startSectionId: string;
  endSectionId: string;
  startIndex: number;
  endIndex: number;
  length: number;
}

/** The document's journey through its primary settings. Adjacency
 *  is strict: a stay or transition is counted only between
 *  consecutive sections that both have a primary setting, so an
 *  untagged section breaks the journey instead of inventing a move
 *  across it. */
export interface SettingSequence {
  /** Primary setting per tagged section, in document order. */
  steps: SettingPrimaryStep[];
  /** Adjacent pairs where the primary setting changes. */
  transitionCount: number;
  /** Adjacent pairs where the primary setting stays. */
  stayCount: number;
  /** transitionCount + stayCount. */
  adjacencyPairs: number;
  /** stayCount / adjacencyPairs; null when there are no pairs. */
  stayRate: number | null;
  /** Moves aggregated by from→to, most travelled first. */
  transitions: SettingTransition[];
  distinctPrimaryCount: number;
  firstPrimarySettingId: string | null;
  lastPrimarySettingId: string | null;
  /** The document ends (as tagged) where it began. */
  returnsToStart: boolean;
  /** Longest unbroken run of one primary setting; earliest on ties. */
  longestStay: SettingStay | null;
  /** Setting primary in the most sections; definition order breaks
   *  ties. Null when nothing is tagged. */
  homeBaseSettingId: string | null;
  homeBaseSectionCount: number;
  /** homeBaseSectionCount / tagged sections. */
  homeBaseShare: number;
  untaggedSectionIds: string[];
  /** Sections tagging more than one setting (intercut, remembered
   *  inside present, nested places both tagged, …). */
  intercutSectionIds: string[];
  /** Sections where the primary setting won on a prominence tie. */
  primaryTieSectionIds: string[];
}

const buildSequence = (
  profiles: readonly SettingSectionProfile[],
  definitionOrder: ReadonlyMap<string, number>,
): SettingSequence => {
  const steps: SettingPrimaryStep[] = profiles
    .filter((p) => p.primarySettingId !== null)
    .map((p) => ({
      sectionId: p.sectionId,
      sectionIndex: p.sectionIndex,
      settingId: p.primarySettingId as string,
    }));

  let transitionCount = 0;
  let stayCount = 0;
  const transitionMap = new Map<string, SettingTransition>();
  let longestStay: SettingStay | null = null;
  let currentStay: SettingStay | null = null;
  for (let i = 0; i < steps.length; i++) {
    const step = steps[i];
    const prev = i > 0 ? steps[i - 1] : null;
    const adjacent = prev !== null
      && step.sectionIndex === prev.sectionIndex + 1;
    if (prev && adjacent) {
      if (step.settingId === prev.settingId) {
        stayCount++;
      } else {
        transitionCount++;
        const key = `${prev.settingId}|${step.settingId}`;
        const existing = transitionMap.get(key);
        if (existing) existing.count++;
        else {
          transitionMap.set(key, {
            fromSettingId: prev.settingId,
            toSettingId: step.settingId,
            count: 1,
            firstSectionId: step.sectionId,
          });
        }
      }
    }
    if (currentStay && adjacent
      && step.settingId === currentStay.settingId) {
      currentStay.endSectionId = step.sectionId;
      currentStay.endIndex = step.sectionIndex;
      currentStay.length++;
    } else {
      currentStay = {
        settingId: step.settingId,
        startSectionId: step.sectionId,
        endSectionId: step.sectionId,
        startIndex: step.sectionIndex,
        endIndex: step.sectionIndex,
        length: 1,
      };
    }
    if (!longestStay || currentStay.length > longestStay.length) {
      longestStay = { ...currentStay };
    }
  }

  const primaryCounts = new Map<string, number>();
  for (const step of steps) {
    primaryCounts.set(
      step.settingId, (primaryCounts.get(step.settingId) ?? 0) + 1);
  }
  let homeBaseSettingId: string | null = null;
  let homeBaseSectionCount = 0;
  for (const [settingId, count] of primaryCounts) {
    const better = count > homeBaseSectionCount
      || (count === homeBaseSectionCount && homeBaseSettingId !== null
        && (definitionOrder.get(settingId) ?? 0)
          < (definitionOrder.get(homeBaseSettingId) ?? 0));
    if (homeBaseSettingId === null || better) {
      homeBaseSettingId = settingId;
      homeBaseSectionCount = count;
    }
  }

  const adjacencyPairs = transitionCount + stayCount;
  return {
    steps,
    transitionCount,
    stayCount,
    adjacencyPairs,
    stayRate: adjacencyPairs > 0
      ? share(stayCount, adjacencyPairs) : null,
    transitions: [...transitionMap.values()].sort((a, b) =>
      b.count - a.count
      || a.fromSettingId.localeCompare(b.fromSettingId)
      || a.toSettingId.localeCompare(b.toSettingId)),
    distinctPrimaryCount: primaryCounts.size,
    firstPrimarySettingId: steps.length ? steps[0].settingId : null,
    lastPrimarySettingId: steps.length
      ? steps[steps.length - 1].settingId : null,
    returnsToStart: steps.length >= 2
      && steps[0].settingId === steps[steps.length - 1].settingId,
    longestStay,
    homeBaseSettingId,
    homeBaseSectionCount,
    homeBaseShare: share(homeBaseSectionCount, steps.length),
    untaggedSectionIds: profiles
      .filter((p) => p.visitCount === 0).map((p) => p.sectionId),
    intercutSectionIds: profiles
      .filter((p) => p.visitCount > 1).map((p) => p.sectionId),
    primaryTieSectionIds: profiles
      .filter((p) => p.primaryTie).map((p) => p.sectionId),
  };
};

export type SettingCooccurrenceRelation =
  | "identical" | "a-contains-b" | "b-contains-a" | "overlapping";

export interface SettingCooccurrence {
  settingAId: string;
  settingBId: string;
  sharedSectionIds: string[];
  sharedCount: number;
  unionCount: number;
  /** shared / union over tagged section sets. */
  jaccard: number;
  relation: SettingCooccurrenceRelation;
  firstSharedSectionId: string;
}

export interface SettingConcentration {
  /** Shannon entropy (nats) over visit shares; 0 when no visits. */
  entropy: number;
  /** exp(entropy): how many settings the visits effectively spread over. */
  effectiveSettingCount: number;
  topSettingId: string | null;
  topShare: number;
  taggedSettingCount: number;
}

export function settingConcentration(
  tracks: readonly SettingTrack[],
): SettingConcentration {
  const tagged = tracks.filter((t) => t.visitCount > 0);
  const total = tagged.reduce((sum, t) => sum + t.visitCount, 0);
  if (total === 0) {
    return {
      entropy: 0, effectiveSettingCount: 0, topSettingId: null,
      topShare: 0, taggedSettingCount: 0,
    };
  }
  let entropy = 0;
  let top = tagged[0];
  for (const track of tagged) {
    const p = track.visitCount / total;
    entropy -= p * Math.log(p);
    if (track.visitCount > top.visitCount) top = track;
  }
  return {
    entropy: round4(entropy),
    effectiveSettingCount: round2(Math.exp(entropy)),
    topSettingId: top.settingId,
    topShare: share(top.visitCount, total),
    taggedSettingCount: tagged.length,
  };
}

export interface SettingNesting {
  settingId: string;
  parentSettingId: string;
  /** Child's tagged span lies within the parent's first..last tag;
   *  null when either side is untagged. Spatial nesting does not
   *  require the parent to be tagged wherever the child is — a
   *  kitchen scene need not also tag the house — so this reports
   *  span containment, not set containment. */
  spanInsideParent: boolean | null;
  /** Share of the child's tagged sections inside the parent's span. */
  containment: number | null;
  /** Sections where both child and parent are tagged. */
  coTaggedSectionIds: string[];
}

export interface SettingHierarchy {
  rootIds: string[];
  /** Parent id names no declared setting. */
  orphanIds: string[];
  /** Settings sitting on a parent cycle (depth is null for them
   *  and for anything hanging below them). */
  cycleIds: string[];
  childrenByParent: Record<string, string[]>;
  depthById: Record<string, number | null>;
  nesting: SettingNesting[];
}

const buildHierarchy = (
  settings: readonly StorySetting[],
  tracks: readonly SettingTrack[],
): SettingHierarchy => {
  const byId = new Map(settings.map((s) => [s.id, s]));
  const trackById = new Map(tracks.map((t) => [t.settingId, t]));
  const childrenByParent: Record<string, string[]> = {};
  const rootIds: string[] = [];
  const orphanIds: string[] = [];
  for (const setting of settings) {
    if (!setting.parentSettingId) {
      rootIds.push(setting.id);
    } else if (!byId.has(setting.parentSettingId)) {
      orphanIds.push(setting.id);
    } else {
      (childrenByParent[setting.parentSettingId] ??= []).push(setting.id);
    }
  }
  const cycleIds: string[] = [];
  const depthById: Record<string, number | null> = {};
  for (const setting of settings) {
    const seen = new Set<string>();
    let cursor: StorySetting | undefined = setting;
    let depth = 0;
    let cyclic = false;
    let broken = false;
    while (cursor && cursor.parentSettingId) {
      if (seen.has(cursor.id)) { cyclic = true; break; }
      seen.add(cursor.id);
      const parent: StorySetting | undefined =
        byId.get(cursor.parentSettingId);
      if (!parent) { broken = true; break; }
      depth++;
      cursor = parent;
      if (seen.has(cursor.id)) { cyclic = true; break; }
    }
    if (cyclic && !cycleIds.includes(setting.id)) {
      // Only settings actually on the loop are cycle members; a
      // setting merely hanging below one gets null depth without
      // being named a member. Re-walk to find the loop itself.
      const path: string[] = [];
      let node: StorySetting | undefined = setting;
      while (node && !path.includes(node.id)) {
        path.push(node.id);
        node = node.parentSettingId
          ? byId.get(node.parentSettingId) : undefined;
      }
      if (node) {
        for (const id of path.slice(path.indexOf(node.id))) {
          if (!cycleIds.includes(id)) cycleIds.push(id);
        }
      }
    }
    depthById[setting.id] = cyclic || broken ? null : depth;
  }
  const nesting: SettingNesting[] = [];
  for (const setting of settings) {
    if (!setting.parentSettingId || !byId.has(setting.parentSettingId)) {
      continue;
    }
    const child = trackById.get(setting.id);
    const parent = trackById.get(setting.parentSettingId);
    const parentSections = new Set(parent?.taggedSectionIds ?? []);
    const coTaggedSectionIds = (child?.taggedSectionIds ?? [])
      .filter((id) => parentSections.has(id));
    if (!child || !parent || child.taggedIndexes.length === 0
      || parent.taggedIndexes.length === 0) {
      nesting.push({
        settingId: setting.id,
        parentSettingId: setting.parentSettingId,
        spanInsideParent: null,
        containment: null,
        coTaggedSectionIds,
      });
      continue;
    }
    const lo = parent.taggedIndexes[0];
    const hi = parent.taggedIndexes[parent.taggedIndexes.length - 1];
    const inside = child.taggedIndexes.filter(
      (i) => i >= lo && i <= hi).length;
    nesting.push({
      settingId: setting.id,
      parentSettingId: setting.parentSettingId,
      spanInsideParent: inside === child.taggedIndexes.length,
      containment: share(inside, child.taggedIndexes.length),
      coTaggedSectionIds,
    });
  }
  return { rootIds, orphanIds, cycleIds, childrenByParent, depthById, nesting };
};

export interface StorySettingAnalysis {
  settingCount: number;
  activeSettingCount: number;
  sectionCount: number;
  /** Visits kept after pruning orphans. */
  visitCount: number;
  orphanVisitCount: number;
  taggedSectionCount: number;
  /** taggedSectionCount / sectionCount. */
  coverage: number;
  tracks: SettingTrack[];
  sectionProfiles: SettingSectionProfile[];
  sequence: SettingSequence;
  /** Pairs sharing at least one tagged section, most shared first. */
  cooccurrence: SettingCooccurrence[];
  concentration: SettingConcentration;
  kindMix: SettingMixEntry<SettingKind>[];
  scaleMix: SettingMixEntry<SettingScale>[];
  accessMix: SettingMixEntry<SettingAccess>[];
  statusMix: SettingMixEntry<SettingStatus>[];
  roleMix: SettingMixEntry<SettingRole>[];
  modeMix: SettingMixEntry<SettingMode>[];
  conditionMix: SettingMixEntry<SettingCondition>[];
  /** Per-sense visit counts across the document; share of visits. */
  senseMix: SettingMixEntry<SettingSense>[];
  sensesNeverUsed: SettingSense[];
  hierarchy: SettingHierarchy;
  untaggedSettingIds: string[];
  singleVisitSettingIds: string[];
  /** Tagged, but never with mode "present" — invoked only. */
  invokedOnlySettingIds: string[];
  /** Active settings whose last tag sits at least the dormant
   *  threshold of sections before the end. */
  dormantAtEndIds: string[];
  ruinedAtEndIds: string[];
  transformedSettingIds: string[];
  notes: SettingDepthNote[];
}

export function analyzeStorySettings(
  settings: readonly StorySetting[],
  visits: readonly SettingVisit[],
  sections: readonly SettingSectionRef[],
  options: AnalyzeSettingsOptions = {},
): StorySettingAnalysis {
  const cleanSettings = sanitizeStorySettings(settings);
  const sectionResult = sanitizeSettingSections(sections);
  const cleanSections = sectionResult.sections;
  const returnAbsent = Math.trunc(cleanOption(
    options.returnAbsentSections,
    DEFAULT_SETTING_RETURN_ABSENT_SECTIONS, 0));
  const dormantTrailing = Math.trunc(cleanOption(
    options.dormantTrailingSections,
    DEFAULT_SETTING_DORMANT_TRAILING_SECTIONS, 0));

  const pruned = pruneSettingVisits(
    sanitizeSettingVisits(visits),
    cleanSettings.map((s) => s.id),
    cleanSections.map((s) => s.id));
  const sectionIndex = new Map(cleanSections.map((s, i) => [s.id, i]));
  const visitsBySetting = new Map<string, TrackVisit[]>();
  const visitsBySection = new Map<string, SettingVisit[]>();
  for (const visit of pruned.visits) {
    const entry = {
      visit, index: sectionIndex.get(visit.sectionId) as number,
    };
    const list = visitsBySetting.get(visit.settingId) ?? [];
    list.push(entry);
    visitsBySetting.set(visit.settingId, list);
    const sectionList = visitsBySection.get(visit.sectionId) ?? [];
    sectionList.push(visit);
    visitsBySection.set(visit.sectionId, sectionList);
  }
  for (const list of visitsBySetting.values()) {
    list.sort((a, b) => a.index - b.index);
  }

  const tracks = cleanSettings.map((setting) => buildTrack(
    setting,
    visitsBySetting.get(setting.id) ?? [],
    cleanSections,
    returnAbsent));
  const trackById = new Map(tracks.map((t) => [t.settingId, t]));
  const definitionOrder = new Map(cleanSettings.map((s, i) => [s.id, i]));

  const sectionProfiles: SettingSectionProfile[] = cleanSections.map(
    (section, index) => {
      const here = [...(visitsBySection.get(section.id) ?? [])].sort(
        (a, b) => (definitionOrder.get(a.settingId) ?? 0)
          - (definitionOrder.get(b.settingId) ?? 0));
      const agencies = here
        .map((v) => v.agency)
        .filter((a): a is SettingAgency => a !== null);
      const topProminence = here.length
        ? Math.max(...here.map((v) => v.prominence)) : null;
      const primaryCandidates = topProminence === null ? []
        : here.filter((v) => v.prominence === topProminence);
      return {
        sectionId: section.id,
        sectionIndex: index,
        title: section.title,
        chapterId: section.chapterId,
        kind: section.kind,
        settingIds: here.map((v) => v.settingId),
        visitCount: here.length,
        primarySettingId: primaryCandidates.length
          ? primaryCandidates[0].settingId : null,
        primaryTie: primaryCandidates.length > 1,
        foregroundCount: here.filter((v) => v.prominence === 3).length,
        meanAgency: meanOf(agencies),
        maxAgency: agencies.length
          ? (Math.max(...agencies) as SettingAgency) : null,
        rolesPresent: SETTING_ROLES.filter(
          (r) => here.some((v) => v.role === r)),
        modesPresent: SETTING_MODES.filter(
          (m) => here.some((v) => v.mode === m)),
        sensesPresent: SETTING_SENSES.filter(
          (sense) => here.some((v) => v.senses.includes(sense))),
      };
    });

  const sequence = buildSequence(sectionProfiles, definitionOrder);

  const cooccurrence: SettingCooccurrence[] = [];
  for (let i = 0; i < tracks.length; i++) {
    for (let j = i + 1; j < tracks.length; j++) {
      const a = tracks[i];
      const b = tracks[j];
      if (a.visitCount === 0 || b.visitCount === 0) continue;
      const bSet = new Set(b.taggedSectionIds);
      const shared = a.taggedSectionIds.filter((id) => bSet.has(id));
      if (shared.length === 0) continue;
      const union = a.visitCount + b.visitCount - shared.length;
      cooccurrence.push({
        settingAId: a.settingId,
        settingBId: b.settingId,
        sharedSectionIds: shared,
        sharedCount: shared.length,
        unionCount: union,
        jaccard: share(shared.length, union),
        relation: shared.length === a.visitCount
          && shared.length === b.visitCount ? "identical"
          : shared.length === b.visitCount ? "a-contains-b"
          : shared.length === a.visitCount ? "b-contains-a"
          : "overlapping",
        firstSharedSectionId: shared[0],
      });
    }
  }
  cooccurrence.sort((x, y) =>
    y.sharedCount - x.sharedCount
    || y.jaccard - x.jaccard
    || x.settingAId.localeCompare(y.settingAId)
    || x.settingBId.localeCompare(y.settingBId));

  const hierarchy = buildHierarchy(cleanSettings, tracks);
  const untaggedSettingIds = tracks
    .filter((t) => t.visitCount === 0).map((t) => t.settingId);
  const singleVisitSettingIds = tracks
    .filter((t) => t.visitCount === 1).map((t) => t.settingId);
  const invokedOnlySettingIds = tracks
    .filter((t) => t.visitCount > 0 && t.presentCount === 0
      && t.invokedCount > 0)
    .map((t) => t.settingId);
  const dormantAtEndIds = tracks
    .filter((t) => t.status === "active" && t.visitCount > 0
      && t.trailingAbsence >= dormantTrailing)
    .map((t) => t.settingId);
  const ruinedAtEndIds = tracks
    .filter((t) => t.ending === "ruined").map((t) => t.settingId);
  const transformedSettingIds = tracks
    .filter((t) => t.transformedCount > 0).map((t) => t.settingId);

  const senseCounts = new Map<SettingSense, number>();
  for (const visit of pruned.visits) {
    for (const sense of visit.senses) {
      senseCounts.set(sense, (senseCounts.get(sense) ?? 0) + 1);
    }
  }
  const sensesNeverUsed = SETTING_SENSES.filter(
    (sense) => (senseCounts.get(sense) ?? 0) === 0);

  const notes: SettingDepthNote[] = [];
  const push = (
    code: string,
    severity: "warn" | "info",
    message: string,
    refId: string | null,
  ) => notes.push({ code, severity, message, refId });

  if (sectionResult.duplicateIds.length > 0) {
    push("duplicate-section-ids", "warn",
      `Section ids appear more than once (first kept): ${sectionResult.duplicateIds.join(", ")}.`,
      null);
  }
  if (pruned.pruned > 0) {
    push("orphan-visits-pruned", "warn",
      `${pruned.pruned} visit(s) pointed at deleted settings or sections and were left out of the analysis.`,
      null);
  }
  const nameGroups = new Map<string, string[]>();
  for (const setting of cleanSettings) {
    const key = settingNameKey(setting.name);
    const group = nameGroups.get(key) ?? [];
    group.push(setting.id);
    nameGroups.set(key, group);
  }
  for (const [key, ids] of nameGroups) {
    if (ids.length > 1) {
      push("duplicate-setting-name", "warn",
        `${ids.length} settings share the name "${key}" (${ids.join(", ")}); visits stay attached by id.`,
        ids[0]);
    }
  }
  if (cleanSections.length > 0 && sequence.untaggedSectionIds.length > 0
    && pruned.visits.length > 0) {
    push("sections-without-setting", "info",
      `${sequence.untaggedSectionIds.length} section(s) tag no setting (${sequence.untaggedSectionIds.join(", ")}); the journey breaks there.`,
      sequence.untaggedSectionIds[0]);
  }
  if (pruned.visits.length > 0 && sensesNeverUsed.length > 0) {
    push("senses-never-used", "info",
      `No visit is tagged through: ${sensesNeverUsed.join(", ")}.`,
      null);
  }
  for (const setting of cleanSettings) {
    const track = trackById.get(setting.id) as SettingTrack;
    if (track.visitCount === 0 && setting.status !== "retired") {
      push("setting-untagged", "info",
        `"${setting.name}" is declared but tagged in no section.`,
        setting.id);
    }
    if (track.visitCount > 0 && track.sensesCovered.length === 1
      && track.sensesCovered[0] === "sight") {
      push("setting-sight-only", "info",
        `"${setting.name}" is only ever tagged through sight.`,
        setting.id);
    }
    if (track.visitCount > 0 && track.noSenseCount === track.visitCount) {
      push("setting-no-senses", "info",
        `"${setting.name}" has visits but no senses tagged on any of them.`,
        setting.id);
    }
    if (invokedOnlySettingIds.includes(setting.id)) {
      push("setting-invoked-only", "info",
        `"${setting.name}" is remembered, described, or imagined but never entered.`,
        setting.id);
    }
    if (setting.status === "retired" && track.visitCount > 0
      && track.presentCount > 0) {
      push("setting-retired-but-entered", "info",
        `"${setting.name}" is declared retired, but ${track.presentCount} visit(s) are tagged present.`,
        setting.id);
    }
    if (track.ending === "ruined") {
      push("setting-left-ruined", "info",
        `"${setting.name}" is last seen ruined.`,
        setting.id);
    }
    if (track.conditionShape === "wearing" && track.restoredCount === 0
      && track.transformedCount === 0) {
      push("setting-wearing", "info",
        `"${setting.name}" wears from ${track.firstCondition} to ${track.lastCondition} across its ranked visits.`,
        setting.id);
    }
    if (dormantAtEndIds.includes(setting.id)) {
      push("setting-dormant-at-end", "info",
        `"${setting.name}" is active but last tagged ${track.trailingAbsence} section(s) before the end.`,
        setting.id);
    }
  }
  for (const id of hierarchy.orphanIds) {
    push("setting-parent-missing", "warn",
      `"${trackById.get(id)?.name ?? id}" names a parent setting that is not declared.`,
      id);
  }
  if (hierarchy.cycleIds.length > 0) {
    push("setting-parent-cycle", "warn",
      `Parent links form a cycle (${hierarchy.cycleIds.join(", ")}); depth is left unset for those settings.`,
      hierarchy.cycleIds[0]);
  }
  for (const nesting of hierarchy.nesting) {
    if (nesting.spanInsideParent === false) {
      push("setting-outside-parent-span", "info",
        `"${trackById.get(nesting.settingId)?.name ?? nesting.settingId}" is tagged outside the span where its parent is tagged.`,
        nesting.settingId);
    }
  }

  const taggedSectionCount = sectionProfiles
    .filter((p) => p.visitCount > 0).length;
  return {
    settingCount: cleanSettings.length,
    activeSettingCount: cleanSettings
      .filter((s) => s.status === "active").length,
    sectionCount: cleanSections.length,
    visitCount: pruned.visits.length,
    orphanVisitCount: pruned.pruned,
    taggedSectionCount,
    coverage: share(taggedSectionCount, cleanSections.length),
    tracks,
    sectionProfiles,
    sequence,
    cooccurrence,
    concentration: settingConcentration(tracks),
    kindMix: mixOf(cleanSettings.map((s) => s.kind), SETTING_KINDS),
    scaleMix: mixOf(cleanSettings.map((s) => s.scale), SETTING_SCALES),
    accessMix: mixOf(cleanSettings.map((s) => s.access), SETTING_ACCESSES),
    statusMix: mixOf(cleanSettings.map((s) => s.status), SETTING_STATUSES),
    roleMix: mixOf(pruned.visits.map((v) => v.role), SETTING_ROLES),
    modeMix: mixOf(pruned.visits.map((v) => v.mode), SETTING_MODES),
    conditionMix: mixOf(
      pruned.visits.map((v) => v.condition), SETTING_CONDITIONS),
    senseMix: SETTING_SENSES
      .filter((sense) => (senseCounts.get(sense) ?? 0) > 0)
      .map((sense) => ({
        id: sense,
        count: senseCounts.get(sense) as number,
        share: share(senseCounts.get(sense) as number, pruned.visits.length),
      })),
    sensesNeverUsed: [...sensesNeverUsed],
    hierarchy,
    untaggedSettingIds,
    singleVisitSettingIds,
    invokedOnlySettingIds,
    dormantAtEndIds,
    ruinedAtEndIds,
    transformedSettingIds,
    notes,
  };
}

export function settingTrackFor(
  analysis: StorySettingAnalysis,
  settingId: string,
): SettingTrack | null {
  return analysis.tracks.find((t) => t.settingId === settingId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles, report, comparison                                  */
/* ------------------------------------------------------------------ */

export interface SettingGroupProfile {
  /** Chapter id or kind; "" is the ungrouped bucket. */
  groupId: string;
  sectionCount: number;
  taggedSectionCount: number;
  /** Visit count per setting id (only settings visited in this group). */
  settingCounts: Record<string, number>;
  /** Settings tied for the highest count here; empty when untagged. */
  dominantSettingIds: string[];
  meanAgency: number | null;
  maxAgency: number | null;
  /** Union of senses tagged in this group, in catalog order. */
  sensesPresent: SettingSense[];
  /** Primary-setting changes between adjacent sections in this group. */
  transitionCount: number;
}

/** Setting presence grouped by chapter or by section kind, in
 *  first-appearance order of the groups. Transitions count only
 *  between adjacent sections inside the same group, so a chapter
 *  break is not charged as a journey move. */
export function settingGroupProfiles(
  settings: readonly StorySetting[],
  visits: readonly SettingVisit[],
  sections: readonly SettingSectionRef[],
  groupBy: "chapter" | "kind",
): SettingGroupProfile[] {
  const cleanSettings = sanitizeStorySettings(settings);
  const settingIds = new Set(cleanSettings.map((s) => s.id));
  const definitionOrder = new Map(cleanSettings.map((s, i) => [s.id, i]));
  const visitsBySection = new Map<string, SettingVisit[]>();
  for (const visit of sanitizeSettingVisits(visits)) {
    if (!settingIds.has(visit.settingId)) continue;
    const list = visitsBySection.get(visit.sectionId) ?? [];
    list.push(visit);
    visitsBySection.set(visit.sectionId, list);
  }
  interface GroupAcc extends SettingGroupProfile {
    agencies: number[];
    senses: Set<SettingSense>;
    lastPrimary: string | null;
    lastIndex: number;
  }
  const groups = new Map<string, GroupAcc>();
  const cleanSections = sanitizeSettingSections(sections).sections;
  cleanSections.forEach((section, index) => {
    const groupId = groupBy === "chapter" ? section.chapterId : section.kind;
    let group = groups.get(groupId);
    if (!group) {
      group = {
        groupId, sectionCount: 0, taggedSectionCount: 0,
        settingCounts: {}, dominantSettingIds: [],
        meanAgency: null, maxAgency: null, sensesPresent: [],
        transitionCount: 0, agencies: [], senses: new Set(),
        lastPrimary: null, lastIndex: -2,
      };
      groups.set(groupId, group);
    }
    group.sectionCount++;
    const here = [...(visitsBySection.get(section.id) ?? [])].sort(
      (a, b) => (definitionOrder.get(a.settingId) ?? 0)
        - (definitionOrder.get(b.settingId) ?? 0));
    let primary: string | null = null;
    if (here.length > 0) {
      group.taggedSectionCount++;
      const topProminence = Math.max(...here.map((v) => v.prominence));
      primary = here.find(
        (v) => v.prominence === topProminence)?.settingId ?? null;
      for (const visit of here) {
        group.settingCounts[visit.settingId] =
          (group.settingCounts[visit.settingId] ?? 0) + 1;
        if (visit.agency !== null) group.agencies.push(visit.agency);
        for (const sense of visit.senses) group.senses.add(sense);
      }
    }
    if (primary !== null && group.lastPrimary !== null
      && index === group.lastIndex + 1
      && primary !== group.lastPrimary) {
      group.transitionCount++;
    }
    group.lastPrimary = primary;
    group.lastIndex = index;
  });
  return [...groups.values()].map(
    ({ agencies, senses, lastPrimary: _lp, lastIndex: _li, ...group }) => {
      const counts = Object.values(group.settingCounts);
      if (counts.length) {
        const max = Math.max(...counts);
        group.dominantSettingIds = cleanSettings
          .map((s) => s.id)
          .filter((id) => group.settingCounts[id] === max);
      }
      group.meanAgency = meanOf(agencies);
      group.maxAgency = agencies.length
        ? (Math.max(...agencies) as SettingAgency) : null;
      group.sensesPresent = SETTING_SENSES.filter(
        (sense) => senses.has(sense));
      return group;
    });
}

export interface SettingDepthInput {
  settings: readonly StorySetting[];
  visits: readonly SettingVisit[];
  sections: readonly SettingSectionRef[];
  options?: AnalyzeSettingsOptions;
}

export interface SettingDepthReport {
  headline: {
    settingCount: number;
    activeSettingCount: number;
    sectionCount: number;
    visitCount: number;
    taggedSectionCount: number;
    coverage: number;
    topSettingId: string | null;
    topShare: number;
    effectiveSettingCount: number;
    homeBaseSettingId: string | null;
    homeBaseShare: number;
    transitionCount: number;
    distinctPrimaryCount: number;
    returnsToStart: boolean;
    ruinedAtEndCount: number;
    invokedOnlyCount: number;
  };
  analysis: StorySettingAnalysis;
  byChapter: SettingGroupProfile[];
  byKind: SettingGroupProfile[];
  notes: SettingDepthNote[];
}

export function buildSettingDepthReport(
  input: SettingDepthInput,
): SettingDepthReport {
  const analysis = analyzeStorySettings(
    input.settings, input.visits, input.sections, input.options ?? {});
  return {
    headline: {
      settingCount: analysis.settingCount,
      activeSettingCount: analysis.activeSettingCount,
      sectionCount: analysis.sectionCount,
      visitCount: analysis.visitCount,
      taggedSectionCount: analysis.taggedSectionCount,
      coverage: analysis.coverage,
      topSettingId: analysis.concentration.topSettingId,
      topShare: analysis.concentration.topShare,
      effectiveSettingCount:
        analysis.concentration.effectiveSettingCount,
      homeBaseSettingId: analysis.sequence.homeBaseSettingId,
      homeBaseShare: analysis.sequence.homeBaseShare,
      transitionCount: analysis.sequence.transitionCount,
      distinctPrimaryCount: analysis.sequence.distinctPrimaryCount,
      returnsToStart: analysis.sequence.returnsToStart,
      ruinedAtEndCount: analysis.ruinedAtEndIds.length,
      invokedOnlyCount: analysis.invokedOnlySettingIds.length,
    },
    analysis,
    byChapter: settingGroupProfiles(
      input.settings, input.visits, input.sections, "chapter"),
    byKind: settingGroupProfiles(
      input.settings, input.visits, input.sections, "kind"),
    notes: analysis.notes,
  };
}

export interface SettingTrackDelta {
  settingId: string;
  name: string;
  visitCountBefore: number;
  visitCountAfter: number;
  visitCountDelta: number;
  spreadBefore: number;
  spreadAfter: number;
  presenceShapeBefore: SettingPresenceShape;
  presenceShapeAfter: SettingPresenceShape;
  conditionShapeBefore: SettingConditionShape;
  conditionShapeAfter: SettingConditionShape;
  shapeChanged: boolean;
  endingBefore: SettingEnding;
  endingAfter: SettingEnding;
  sensoryBreadthBefore: number;
  sensoryBreadthAfter: number;
  meanAgencyBefore: number | null;
  meanAgencyAfter: number | null;
}

export interface SettingAnalysisComparison {
  /** Settings present in both snapshots, largest absolute visit
   *  change first. */
  deltas: SettingTrackDelta[];
  addedSettingIds: string[];
  removedSettingIds: string[];
  /** Not ending ruined before, ending ruined after. */
  newlyRuinedIds: string[];
  /** Ending ruined before, no longer ending ruined after. */
  noLongerRuinedIds: string[];
  sectionCountBefore: number;
  sectionCountAfter: number;
  coverageBefore: number;
  coverageAfter: number;
  visitCountBefore: number;
  visitCountAfter: number;
  transitionCountBefore: number;
  transitionCountAfter: number;
  homeBaseBefore: string | null;
  homeBaseAfter: string | null;
}

/** Compare two analyses (e.g. before/after a revision pass). Pure
 *  arithmetic on the derivations; neither snapshot is the standard. */
export function compareSettingAnalyses(
  before: StorySettingAnalysis,
  after: StorySettingAnalysis,
): SettingAnalysisComparison {
  const beforeById = new Map(before.tracks.map((t) => [t.settingId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.settingId, t]));
  const deltas: SettingTrackDelta[] = [];
  const newlyRuinedIds: string[] = [];
  const noLongerRuinedIds: string[] = [];
  for (const [settingId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(settingId);
    if (!beforeTrack) continue;
    deltas.push({
      settingId,
      name: afterTrack.name,
      visitCountBefore: beforeTrack.visitCount,
      visitCountAfter: afterTrack.visitCount,
      visitCountDelta: afterTrack.visitCount - beforeTrack.visitCount,
      spreadBefore: beforeTrack.spread,
      spreadAfter: afterTrack.spread,
      presenceShapeBefore: beforeTrack.presenceShape,
      presenceShapeAfter: afterTrack.presenceShape,
      conditionShapeBefore: beforeTrack.conditionShape,
      conditionShapeAfter: afterTrack.conditionShape,
      shapeChanged:
        beforeTrack.presenceShape !== afterTrack.presenceShape
        || beforeTrack.conditionShape !== afterTrack.conditionShape,
      endingBefore: beforeTrack.ending,
      endingAfter: afterTrack.ending,
      sensoryBreadthBefore: beforeTrack.sensoryBreadth,
      sensoryBreadthAfter: afterTrack.sensoryBreadth,
      meanAgencyBefore: beforeTrack.meanAgency,
      meanAgencyAfter: afterTrack.meanAgency,
    });
    if (beforeTrack.ending !== "ruined"
      && afterTrack.ending === "ruined") {
      newlyRuinedIds.push(settingId);
    }
    if (beforeTrack.ending === "ruined"
      && afterTrack.ending !== "ruined") {
      noLongerRuinedIds.push(settingId);
    }
  }
  deltas.sort((a, b) =>
    Math.abs(b.visitCountDelta) - Math.abs(a.visitCountDelta)
    || a.settingId.localeCompare(b.settingId));
  return {
    deltas,
    addedSettingIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedSettingIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    newlyRuinedIds: newlyRuinedIds.sort(),
    noLongerRuinedIds: noLongerRuinedIds.sort(),
    sectionCountBefore: before.sectionCount,
    sectionCountAfter: after.sectionCount,
    coverageBefore: before.coverage,
    coverageAfter: after.coverage,
    visitCountBefore: before.visitCount,
    visitCountAfter: after.visitCount,
    transitionCountBefore: before.sequence.transitionCount,
    transitionCountAfter: after.sequence.transitionCount,
    homeBaseBefore: before.sequence.homeBaseSettingId,
    homeBaseAfter: after.sequence.homeBaseSettingId,
  };
}
