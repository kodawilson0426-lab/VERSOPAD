// VersoPad wave17 lane3 — character depth (descriptive).
//
// Pure model only: no storage, no DOM, no clock, no randomness, no
// imports (standalone, like arcDepth.ts / themeDepth.ts /
// pacingDepth.ts, so the coordinator can barrel it into
// src/story/index.ts later). The coordinator persists profiles,
// traits, bonds, and appearance tags and owns undo; views render
// these derivations.
//
// Deliberately distinct from its neighbours:
//   - arcDepth.ts tracks how one character CHANGES: want versus
//     need, wound, flaw, starting and ending belief, and tagged
//     beats moving toward an end stance. This module records who
//     the character IS at any point — the declared facets of a
//     person, their traits and the tensions between them, their
//     bonds to the rest of the cast, and where on the page each
//     facet is actually shown. A character can be deep and flat,
//     or change a great deal while staying thinly drawn; neither
//     module's numbers substitute for the other's.
//   - codex.ts is the entity registry: names, aliases, mention
//     indexing over draft text, and continuity checks. A profile
//     here may link to a codex record (codexId), but nothing here
//     reads manuscript text or counts mentions — every appearance
//     is writer-tagged, so "mentioned" versus "on the page" is the
//     writer's call, never a string match. Codex relationships
//     record THAT a link exists; a bond here records how the tie
//     feels from one side (kind, warmth, power, hidden or not) and
//     whether the other side declares anything back.
//   - voiceFingerprint.ts measures HOW a character talks from
//     their dialogue lines, and dialogueDepth.ts balances exchange
//     and subtext. Nothing here samples dialogue; a declared
//     signature detail is the writer's note, not a measurement.
//   - continuity.ts tracks entity presence for consistency. The
//     spread / gap / return derivations here describe the shape
//     of a character's presence for the writer's eye; an absence
//     is a shape, never an inconsistency.
//
// Descriptive, never graded, and deliberately no composite
// "depth score": a walk-on with one facet and a protagonist with
// thirteen are both legitimate instruments, and no axis here ranks
// one above another. Each character gets separate, inspectable
// derivations —
//   1. Declared facets: which of the thirteen facet fields (self /
//      drive / history / texture) the writer has filled in. A
//      checklist, not a grade — a mystery figure may be blank on
//      purpose, and the blank is itself information.
//   2. Traits: dimension and polarity mixes, tagged intensity,
//      double-edged traits, and contradiction pairs (a declared
//      tension link, or the same label carried at opposite
//      polarity). Contradiction is reported as structure — the
//      brave coward is a design, not an error.
//   3. Evidence: writer-tagged appearances per section (presence
//      mode, scene function, interiority, prominence, which
//      traits were shown, which facets were revealed). From these
//      come spread, gaps, returns, runs, segment balance, the
//      direct / mediated / indirect presence split, declared-but-
//      never-shown traits and facets, and revealed-but-undeclared
//      facets — the places where the page knows more (or less)
//      than the profile does.
//   4. Bonds: directional ties with warmth and power as tagged
//      from one side, reciprocity, warmth asymmetry between the
//      two directions, and the power mirror residual (the two
//      directions' power tags summed; near zero means the two
//      sides agree about who holds it).
// Cast-level derivations report role / status / presence /
// function tables, facet declaration across the cast, how
// concentrated appearances are (Shannon entropy), co-appearance
// pairs (both characters directly present in a section, with
// Jaccard overlap), isolated and never-appearing characters, and
// duplicate name keys.
//
// Heuristics, stated plainly: segment balance splits sections
// into opening/middle/closing thirds by count; word share is
// reported only when every section carries a word count, and it
// is exposure (a section counts toward every character tagged in
// it), not a partition of the book; co-appearance requires both
// characters directly present (pov / on-page / dialogue-only), so
// being talked about together is not being together; warmth and
// power are writer-tagged or absent, never inferred from kind.
// English labels only; no text is read at all.
//
// PRIVACY: same limit as codex.ts — callers must not compute or
// store character data for locked private documents.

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
const meanOf = (values: readonly number[]): number | null =>
  values.length
    ? round2(values.reduce((sum, v) => sum + v, 0) / values.length)
    : null;

/** Position of index i in a list of n as 0..1 (single item = 0). */
const positionOf = (index: number, count: number): number =>
  count <= 1 ? 0 : round2(index / (count - 1));

export interface CharacterDepthNote {
  code: string;
  severity: "warn" | "info";
  message: string;
  /** Character/section the note is about, when there is one. */
  refId: string | null;
}

/** One row of a vocabulary mix: how many records carry this tag. */
export interface CharacterMixEntry<T extends string> {
  id: T;
  count: number;
  /** count / total records in the mix, rounded to 4 places. */
  share: number;
}

const mixOf = <T extends string>(
  vocab: readonly T[],
  values: readonly T[],
): CharacterMixEntry<T>[] => {
  const counts = new Map<T, number>();
  for (const value of values) {
    counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  return vocab.map((id) => ({
    id,
    count: counts.get(id) ?? 0,
    share: share(counts.get(id) ?? 0, values.length),
  }));
};

/* ------------------------------------------------------------------ */
/* Vocabularies: role, status                                          */
/* ------------------------------------------------------------------ */

export interface CharacterVocabDef<T extends string> {
  id: T;
  name: string;
  /** What the tag records — description, not advice. */
  description: string;
}

/** The part the character plays in the cast, as declared. Closed
 *  vocabulary so cast tables are comparable; "unspecified" is a
 *  legitimate filing state, not a missing one. No role ranks
 *  above another — a catalyst with three scenes can carry a book
 *  a protagonist merely walks through. */
export const CHARACTER_ROLES = [
  "protagonist", "deuteragonist", "antagonist", "supporting",
  "mentor", "foil", "catalyst", "narrator", "ensemble",
  "unspecified",
] as const;
export type CharacterRole = (typeof CHARACTER_ROLES)[number];

export const CHARACTER_ROLE_DEFS:
  readonly CharacterVocabDef<CharacterRole>[] = [
  { id: "protagonist", name: "Protagonist",
    description: "The character whose choices the story principally follows." },
  { id: "deuteragonist", name: "Deuteragonist",
    description: "The second centre of gravity — partner, rival, or co-lead." },
  { id: "antagonist", name: "Antagonist",
    description: "The character whose aims structurally oppose the protagonist's, villain or not." },
  { id: "supporting", name: "Supporting",
    description: "Present in service of scenes and other characters' stories, with a life of their own implied." },
  { id: "mentor", name: "Mentor",
    description: "Carries knowledge, craft, or a stance another character is learning from." },
  { id: "foil", name: "Foil",
    description: "Defined partly by contrast: their way of being throws another character's into relief." },
  { id: "catalyst", name: "Catalyst",
    description: "Arrives, changes what is possible, and may not stay; the effect outlasts the presence." },
  { id: "narrator", name: "Narrator",
    description: "Tells the story, whether or not they also act in it." },
  { id: "ensemble", name: "Ensemble",
    description: "One of a company sharing the centre; no single lead is declared." },
  { id: "unspecified", name: "Unspecified",
    description: "The writer has not named the role; everything else still tracks normally." },
];

export function characterRoleById(
  id: string,
): CharacterVocabDef<CharacterRole> | null {
  return CHARACTER_ROLE_DEFS.find((d) => d.id === id) ?? null;
}

/** Where the character stands as a piece of work. A filing state,
 *  not a judgment: "retired" characters keep their traits, bonds,
 *  and appearances and stay readable. Whether a character is
 *  alive in the story is the writer's facet text, not this tag. */
export const CHARACTER_STATUSES = [
  "planned", "active", "offstage", "paused", "retired",
] as const;
export type CharacterStatus = (typeof CHARACTER_STATUSES)[number];

export const CHARACTER_STATUS_DEFS:
  readonly CharacterVocabDef<CharacterStatus>[] = [
  { id: "planned", name: "Planned",
    description: "Declared ahead of the drafting; appearances may be sparse or absent." },
  { id: "active", name: "Active",
    description: "In play in the current draft." },
  { id: "offstage", name: "Offstage",
    description: "Deliberately kept out of direct presence — talked about, remembered, awaited." },
  { id: "paused", name: "Paused",
    description: "Deliberately set aside for now; records stay as tagged." },
  { id: "retired", name: "Retired",
    description: "Cut or merged away. Kept readable so their records are not silently lost." },
];

export function characterStatusById(
  id: string,
): CharacterVocabDef<CharacterStatus> | null {
  return CHARACTER_STATUS_DEFS.find((d) => d.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Declared facets: who the character is, in thirteen fields             */
/* ------------------------------------------------------------------ */

/** The four facet dimensions, in checklist order. */
export const CHARACTER_FACET_DIMENSIONS = [
  "self", "drive", "history", "texture",
] as const;
export type CharacterFacetDimension =
  (typeof CHARACTER_FACET_DIMENSIONS)[number];

export const CHARACTER_FACET_DIMENSION_DEFS:
  readonly CharacterVocabDef<CharacterFacetDimension>[] = [
  { id: "self", name: "Self",
    description: "Who they take themselves to be, who they perform, and who they are unobserved." },
  { id: "drive", name: "Drive",
    description: "What pulls them, what they fear, what they value, and where they stop." },
  { id: "history", name: "History",
    description: "What made them, what they hide, and what is still unfinished." },
  { id: "texture", name: "Texture",
    description: "The repeatable surface detail that makes them recognisable in a scene." },
];

export function characterFacetDimensionById(
  id: string,
): CharacterVocabDef<CharacterFacetDimension> | null {
  return CHARACTER_FACET_DIMENSION_DEFS.find((d) => d.id === id) ?? null;
}

/** The thirteen declared facet fields, in checklist order. Distinct
 *  from arcDepth's want/need/wound/flaw/beliefs: those describe a
 *  change in progress, these describe a person at rest — desire
 *  here is what they reach for in a scene, not the arc's want,
 *  and formativeEvent is biography, not the wound a stance
 *  protects. A writer may keep both; neither is derived from the
 *  other. */
export const CHARACTER_FACETS = [
  "selfImage", "publicMask", "privateSelf",
  "desire", "fear", "coreValue", "lineNotCrossed",
  "formativeEvent", "secret", "unfinishedBusiness",
  "habit", "tell", "signatureDetail",
] as const;
export type CharacterFacetId = (typeof CHARACTER_FACETS)[number];

export interface CharacterFacetDef {
  id: CharacterFacetId;
  dimension: CharacterFacetDimension;
  name: string;
  /** The question the field answers, as a prompt for the writer. */
  prompt: string;
}

export const CHARACTER_FACET_DEFS: readonly CharacterFacetDef[] = [
  { id: "selfImage", dimension: "self", name: "Self-image",
    prompt: "Who do they believe they are, in their own words?" },
  { id: "publicMask", dimension: "self", name: "Public mask",
    prompt: "Who do they perform for other people?" },
  { id: "privateSelf", dimension: "self", name: "Private self",
    prompt: "Who are they when nobody is watching?" },
  { id: "desire", dimension: "drive", name: "Desire",
    prompt: "What do they reach for, scene by scene?" },
  { id: "fear", dimension: "drive", name: "Fear",
    prompt: "What are they organised around avoiding?" },
  { id: "coreValue", dimension: "drive", name: "Core value",
    prompt: "What do they protect even when it costs them?" },
  { id: "lineNotCrossed", dimension: "drive", name: "Line not crossed",
    prompt: "What will they not do — yet, or ever?" },
  { id: "formativeEvent", dimension: "history", name: "Formative event",
    prompt: "What happened that made them this way?" },
  { id: "secret", dimension: "history", name: "Secret",
    prompt: "What do they know that the cast (or reader) does not?" },
  { id: "unfinishedBusiness", dimension: "history",
    name: "Unfinished business",
    prompt: "What debt, promise, or grudge is still open?" },
  { id: "habit", dimension: "texture", name: "Habit",
    prompt: "What do they do repeatedly, without deciding to?" },
  { id: "tell", dimension: "texture", name: "Tell",
    prompt: "What gives them away under pressure?" },
  { id: "signatureDetail", dimension: "texture",
    name: "Signature detail",
    prompt: "What object, phrase, or manner makes them recognisable?" },
];

export function characterFacetById(
  id: string,
): CharacterFacetDef | null {
  return CHARACTER_FACET_DEFS.find((d) => d.id === id) ?? null;
}

/** Facet ids belonging to one dimension, in checklist order. */
export function characterFacetsInDimension(
  dimension: CharacterFacetDimension,
): CharacterFacetId[] {
  return CHARACTER_FACET_DEFS
    .filter((d) => d.dimension === dimension)
    .map((d) => d.id);
}

const isFacetId = (raw: unknown): raw is CharacterFacetId =>
  typeof raw === "string" &&
  (CHARACTER_FACETS as readonly string[]).includes(raw);

/** A full facet record with every field blank. */
export const emptyCharacterFacets = (): Record<CharacterFacetId, string> =>
  Object.fromEntries(CHARACTER_FACETS.map((f) => [f, ""])) as
    Record<CharacterFacetId, string>;

/* ------------------------------------------------------------------ */
/* Vocabularies: trait dimension and polarity                          */
/* ------------------------------------------------------------------ */

/** What kind of trait this is. Closed vocabulary so mixes are
 *  comparable across the cast. */
export const CHARACTER_TRAIT_DIMENSIONS = [
  "temperament", "capability", "social", "belief", "physical",
  "unspecified",
] as const;
export type CharacterTraitDimension =
  (typeof CHARACTER_TRAIT_DIMENSIONS)[number];

export const CHARACTER_TRAIT_DIMENSION_DEFS:
  readonly CharacterVocabDef<CharacterTraitDimension>[] = [
  { id: "temperament", name: "Temperament",
    description: "How they are wired: patience, temper, appetite for risk." },
  { id: "capability", name: "Capability",
    description: "What they can do: skill, craft, knowledge, incompetence." },
  { id: "social", name: "Social",
    description: "How they are with people: charm, bluntness, loyalty in company." },
  { id: "belief", name: "Belief",
    description: "What they hold true about the world, people, or themselves." },
  { id: "physical", name: "Physical",
    description: "Body and presence: strength, frailty, grace, scars." },
  { id: "unspecified", name: "Unspecified",
    description: "The writer has not sorted this trait; it still counts." },
];

export function characterTraitDimensionById(
  id: string,
): CharacterVocabDef<CharacterTraitDimension> | null {
  return CHARACTER_TRAIT_DIMENSION_DEFS.find((d) => d.id === id) ?? null;
}

/** How the trait cuts, as the writer judges it in this story.
 *  "double-edged" is a first-class answer, not a failure to
 *  decide: the trait that saves them in one scene and costs them
 *  in another is often the most load-bearing one they have. */
export const CHARACTER_TRAIT_POLARITIES = [
  "strength", "flaw", "double-edged", "neutral", "unspecified",
] as const;
export type CharacterTraitPolarity =
  (typeof CHARACTER_TRAIT_POLARITIES)[number];

export const CHARACTER_TRAIT_POLARITY_DEFS:
  readonly CharacterVocabDef<CharacterTraitPolarity>[] = [
  { id: "strength", name: "Strength",
    description: "Works for them in this story's terms." },
  { id: "flaw", name: "Flaw",
    description: "Works against them, or against people they care about." },
  { id: "double-edged", name: "Double-edged",
    description: "The same trait, saving and costing by turns." },
  { id: "neutral", name: "Neutral",
    description: "Texture without a charge either way." },
  { id: "unspecified", name: "Unspecified",
    description: "The writer has not judged the cut of this trait." },
];

export function characterTraitPolarityById(
  id: string,
): CharacterVocabDef<CharacterTraitPolarity> | null {
  return CHARACTER_TRAIT_POLARITY_DEFS.find((d) => d.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies: presence mode and scene function                      */
/* ------------------------------------------------------------------ */

/** How the character is present in a section, as tagged. The
 *  modes fall into three groups (see characterPresenceGroup):
 *  direct (they are there), mediated (they arrive through memory,
 *  dream, or writing), and indirect (other people carry them
 *  into the scene by talking). An offstage character can dominate
 *  a book entirely in the indirect group; the split makes that
 *  visible instead of counting it as absence. */
export const CHARACTER_PRESENCE_MODES = [
  "pov", "on-page", "dialogue-only", "memory", "dream", "written",
  "mentioned", "reported", "unspecified",
] as const;
export type CharacterPresenceMode =
  (typeof CHARACTER_PRESENCE_MODES)[number];

export const CHARACTER_PRESENCE_DEFS:
  readonly CharacterVocabDef<CharacterPresenceMode>[] = [
  { id: "pov", name: "Point of view",
    description: "The section is filtered through this character's perception." },
  { id: "on-page", name: "On the page",
    description: "Physically present and acting in the scene." },
  { id: "dialogue-only", name: "Dialogue only",
    description: "Present through speech — a voice on a phone, through a door, off-panel." },
  { id: "memory", name: "Memory",
    description: "Present as someone remembers them, flashback included." },
  { id: "dream", name: "Dream",
    description: "Present in a dream, vision, or imagined encounter." },
  { id: "written", name: "Written",
    description: "Present through a letter, message, recording, or document." },
  { id: "mentioned", name: "Mentioned",
    description: "Named or discussed by people who are present." },
  { id: "reported", name: "Reported",
    description: "Their actions arrive second-hand: news, rumour, aftermath." },
  { id: "unspecified", name: "Unspecified",
    description: "Tagged as present, mode not sorted." },
];

export function characterPresenceById(
  id: string,
): CharacterVocabDef<CharacterPresenceMode> | null {
  return CHARACTER_PRESENCE_DEFS.find((d) => d.id === id) ?? null;
}

export type CharacterPresenceGroup =
  | "direct" | "mediated" | "indirect" | "unspecified";

export const CHARACTER_PRESENCE_GROUPS:
  readonly CharacterPresenceGroup[] = [
  "direct", "mediated", "indirect", "unspecified",
];

/** Which presence group a mode belongs to. Direct presence is
 *  what co-appearance and "on the page" derivations count. */
export function characterPresenceGroup(
  mode: CharacterPresenceMode,
): CharacterPresenceGroup {
  switch (mode) {
    case "pov":
    case "on-page":
    case "dialogue-only":
      return "direct";
    case "memory":
    case "dream":
    case "written":
      return "mediated";
    case "mentioned":
    case "reported":
      return "indirect";
    default:
      return "unspecified";
  }
}

/** What the character does for the section they are tagged in,
 *  as the writer judges it. One function per appearance: the
 *  dominant one, since the tag exists to make patterns visible
 *  (a character who only ever witnesses is a shape worth seeing),
 *  not to catalogue every beat. */
export const CHARACTER_SCENE_FUNCTIONS = [
  "drives", "reacts", "obstructs", "reveals", "witnesses",
  "connects", "relieves", "endures", "unspecified",
] as const;
export type CharacterSceneFunction =
  (typeof CHARACTER_SCENE_FUNCTIONS)[number];

export const CHARACTER_SCENE_FUNCTION_DEFS:
  readonly CharacterVocabDef<CharacterSceneFunction>[] = [
  { id: "drives", name: "Drives",
    description: "Their choices move the section; it turns on what they do." },
  { id: "reacts", name: "Reacts",
    description: "The section happens to them and their response is the point." },
  { id: "obstructs", name: "Obstructs",
    description: "They stand between someone and what that someone wants." },
  { id: "reveals", name: "Reveals",
    description: "The section exists to show something about them (or through them)." },
  { id: "witnesses", name: "Witnesses",
    description: "Present to see it; the seeing matters more than any act." },
  { id: "connects", name: "Connects",
    description: "They bring people, information, or places into relation." },
  { id: "relieves", name: "Relieves",
    description: "They lower the pressure: comedy, warmth, breathing room." },
  { id: "endures", name: "Endures",
    description: "They bear the cost of the section; suffering or patience is the beat." },
  { id: "unspecified", name: "Unspecified",
    description: "Tagged as present, function not sorted." },
];

export function characterSceneFunctionById(
  id: string,
): CharacterVocabDef<CharacterSceneFunction> | null {
  return CHARACTER_SCENE_FUNCTION_DEFS.find((d) => d.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Vocabularies: bond kind                                             */
/* ------------------------------------------------------------------ */

/** The kind of tie, declared from the `fromId` side: "mentor"
 *  means fromId mentors toId, "dependent" means fromId depends
 *  on toId, "authority" means fromId holds authority over toId.
 *  The reverse bond, when declared, carries its own kind — the
 *  two need not match, and a mismatch (one side says "friend",
 *  the other says "rival") is reported as the shape it is. */
export const CHARACTER_BOND_KINDS = [
  "family", "romantic", "friend", "ally", "rival", "mentor",
  "dependent", "authority", "unspecified",
] as const;
export type CharacterBondKind = (typeof CHARACTER_BOND_KINDS)[number];

export const CHARACTER_BOND_KIND_DEFS:
  readonly CharacterVocabDef<CharacterBondKind>[] = [
  { id: "family", name: "Family",
    description: "Kin by blood, marriage, adoption, or the writer's say-so." },
  { id: "romantic", name: "Romantic",
    description: "Desire, courtship, partnership, or their remains." },
  { id: "friend", name: "Friend",
    description: "Chosen closeness, however unevenly felt." },
  { id: "ally", name: "Ally",
    description: "Aligned aims; warmth is a separate tag and may be absent." },
  { id: "rival", name: "Rival",
    description: "Competing for the same thing, respect optional." },
  { id: "mentor", name: "Mentor",
    description: "FromId teaches, trains, or forms toId." },
  { id: "dependent", name: "Dependent",
    description: "FromId relies on toId — materially, emotionally, or both." },
  { id: "authority", name: "Authority",
    description: "FromId holds formal or practical power over toId." },
  { id: "unspecified", name: "Unspecified",
    description: "A tie is declared; its kind is not sorted." },
];

export function characterBondKindById(
  id: string,
): CharacterVocabDef<CharacterBondKind> | null {
  return CHARACTER_BOND_KIND_DEFS.find((d) => d.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Scales and caps                                                     */
/* ------------------------------------------------------------------ */

export type CharacterProminence = 1 | 2 | 3;
export const CHARACTER_PROMINENCES: readonly CharacterProminence[] =
  [1, 2, 3];

export const CHARACTER_PROMINENCE_DEFS: readonly {
  value: CharacterProminence;
  name: string;
  description: string;
}[] = [
  { value: 1, name: "Background",
    description: "In the section, but the section is not about them." },
  { value: 2, name: "Present",
    description: "A real participant; the section would read differently without them." },
  { value: 3, name: "Central",
    description: "The section turns on this character." },
];

/** Clamp to a prominence, or null when not a finite number. */
export function clampCharacterProminence(
  raw: unknown,
): CharacterProminence | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.max(1, Math.min(3, Math.round(raw))) as CharacterProminence;
}

/** Interiority: how far inside the character the section goes,
 *  0 (pure exterior) to 3 (deep interior access). Writer-tagged
 *  or absent; never inferred from presence mode — a pov section
 *  can stay resolutely on the surface, and that is a choice the
 *  tag exists to record. */
export function clampCharacterInteriority(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.max(0, Math.min(3, Math.round(raw)));
}

/** Trait intensity 1 (a hint) to 5 (defining), or null. */
export function clampCharacterTraitIntensity(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.max(1, Math.min(5, Math.round(raw)));
}

/** Warmth / power tags: -5 to +5 in tenths, or null when absent.
 *  Warmth runs cold to warm as fromId feels it; power runs from
 *  toId holding it (-5) to fromId holding it (+5). */
export function clampCharacterBondScale(raw: unknown): number | null {
  if (typeof raw !== "number" || !Number.isFinite(raw)) return null;
  return Math.round(Math.max(-5, Math.min(5, raw)) * 10) / 10;
}

export const MAX_CHARACTER_PROFILES = 300;
export const MAX_CHARACTER_TRAITS = 3000;
export const MAX_CHARACTER_BONDS = 2000;
export const MAX_CHARACTER_LINKS = 50;
/** Default absence (in whole sections) before a reappearance
 *  counts as a return rather than a continuation. */
export const DEFAULT_CHARACTER_RETURN_ABSENT_SECTIONS = 2;
/** Default warmth gap between the two directions of a bond pair
 *  at or above which the pair is reported as asymmetric. */
export const DEFAULT_CHARACTER_WARMTH_ASYMMETRY_GAP = 3;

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

const cleanTextList = (raw: unknown, cap: number, textCap: number): string[] => {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    const text = cleanText(item, textCap);
    const key = text.toLowerCase();
    if (text && !seen.has(key)) { seen.add(key); out.push(text); }
    if (out.length >= cap) break;
  }
  return out;
};

/** Normalized name key for duplicate detection ("Mara" ~ " mara "). */
export const characterNameKey = (name: string): string =>
  name.replace(/\s+/g, " ").trim().toLowerCase();

/* ------------------------------------------------------------------ */
/* Character profiles (declared)                                       */
/* ------------------------------------------------------------------ */

export interface CharacterProfile {
  id: string;
  /** Opaque link to a codex entity record; "" when unlinked. */
  codexId: string;
  /** Display name, as the writer writes it. */
  name: string;
  /** Other names the writer uses for them (not searched in text
   *  here — mention indexing is codex.ts's job). */
  aliases: string[];
  role: CharacterRole;
  status: CharacterStatus;
  /** The thirteen declared facet fields; "" = not declared. */
  facets: Record<CharacterFacetId, string>;
  /** Design token for display ("amber", "teal", …); open vocabulary. */
  colorToken: string;
  /** Opaque links to arcDepth arcs this character carries. */
  linkedArcIds: string[];
  createdAt: number;
  updatedAt: number;
}

const cleanRole = (raw: unknown): CharacterRole =>
  CHARACTER_ROLES.includes(raw as CharacterRole)
    ? (raw as CharacterRole) : "unspecified";
const cleanStatus = (raw: unknown): CharacterStatus =>
  CHARACTER_STATUSES.includes(raw as CharacterStatus)
    ? (raw as CharacterStatus) : "active";

const cleanFacets = (raw: unknown): Record<CharacterFacetId, string> => {
  const facets = emptyCharacterFacets();
  if (isRecord(raw)) {
    for (const facet of CHARACTER_FACETS) {
      facets[facet] = cleanText(raw[facet], 500);
    }
  }
  return facets;
};

/** Sanitize untrusted data. Null = unusable (no id or no name).
 *  Unknown role becomes "unspecified" and unknown status
 *  "active": the declaration is the writer's signal, so a partial
 *  profile is kept, not dropped. Aliases equal to the name are
 *  dropped, as are duplicate aliases (case-insensitive). */
export function sanitizeCharacterProfile(
  raw: unknown,
): CharacterProfile | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const name = cleanText(raw.name, 120);
  if (!id || !name) return null;
  return {
    id,
    codexId: cleanId(raw.codexId),
    name,
    aliases: cleanTextList(raw.aliases, 20, 120)
      .filter((a) => a.toLowerCase() !== name.toLowerCase()),
    role: cleanRole(raw.role),
    status: cleanStatus(raw.status),
    facets: cleanFacets(raw.facets),
    colorToken: cleanText(raw.colorToken, 40),
    linkedArcIds: cleanIdList(raw.linkedArcIds, MAX_CHARACTER_LINKS),
    createdAt: cleanTs(raw.createdAt),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; duplicate ids keep the later record. Capped. */
export function sanitizeCharacterProfiles(raw: unknown): CharacterProfile[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, CharacterProfile>();
  for (const item of raw) {
    const profile = sanitizeCharacterProfile(item);
    if (profile) byId.set(profile.id, profile);
  }
  return [...byId.values()].slice(0, MAX_CHARACTER_PROFILES);
}

/** Insert or replace a profile by id. Pure; invalid input is a no-op. */
export function upsertCharacterProfile(
  profiles: readonly CharacterProfile[],
  raw: unknown,
): { ok: boolean; profiles: CharacterProfile[] } {
  const profile = sanitizeCharacterProfile(raw);
  if (!profile) return { ok: false, profiles: [...profiles] };
  const rest = profiles.filter((p) => p.id !== profile.id);
  if (rest.length >= MAX_CHARACTER_PROFILES) {
    return { ok: false, profiles: [...profiles] };
  }
  return { ok: true, profiles: [...rest, profile] };
}

/** Remove a profile. Its traits, bonds, and appearances are not
 *  touched here — prune them with the prune functions so the
 *  removal counts stay visible. */
export function removeCharacterProfile(
  profiles: readonly CharacterProfile[],
  characterId: string,
): CharacterProfile[] {
  return profiles.filter((p) => p.id !== characterId);
}

export function characterProfileById(
  profiles: readonly CharacterProfile[],
  characterId: string,
): CharacterProfile | null {
  return profiles.find((p) => p.id === characterId) ?? null;
}

export interface CharacterFacetChecklist {
  present: CharacterFacetId[];
  missing: CharacterFacetId[];
  /** present / 13, rounded to 4 places. A checklist share, not
   *  a grade: blank facets may be the design. */
  completeness: number;
  byDimension: {
    dimension: CharacterFacetDimension;
    present: number;
    total: number;
    share: number;
  }[];
}

/** Which declared facets carry text, and which are still blank,
 *  overall and per dimension. */
export function characterFacetChecklist(
  profile: CharacterProfile,
): CharacterFacetChecklist {
  const present = CHARACTER_FACETS.filter(
    (f) => profile.facets[f].length > 0);
  const missing = CHARACTER_FACETS.filter(
    (f) => profile.facets[f].length === 0);
  return {
    present: [...present],
    missing: [...missing],
    completeness: share(present.length, CHARACTER_FACETS.length),
    byDimension: CHARACTER_FACET_DIMENSIONS.map((dimension) => {
      const ids = characterFacetsInDimension(dimension);
      const filled = ids.filter(
        (f) => profile.facets[f].length > 0).length;
      return {
        dimension,
        present: filled,
        total: ids.length,
        share: share(filled, ids.length),
      };
    }),
  };
}

/** Substring search over name, aliases, and declared facet text,
 *  case-insensitive. Empty query returns every profile, in input
 *  order. */
export function searchCharacterProfiles(
  profiles: readonly CharacterProfile[],
  query: string,
): CharacterProfile[] {
  const q = query.replace(/\s+/g, " ").trim().toLowerCase();
  if (!q) return [...profiles];
  return profiles.filter((profile) => [
    profile.name,
    ...profile.aliases,
    ...CHARACTER_FACETS.map((f) => profile.facets[f]),
  ].some((field) => field.toLowerCase().includes(q)));
}

/* ------------------------------------------------------------------ */
/* Traits                                                              */
/* ------------------------------------------------------------------ */

export interface CharacterTrait {
  id: string;
  characterId: string;
  /** The trait as the writer names it ("stubborn", "perfect pitch"). */
  label: string;
  dimension: CharacterTraitDimension;
  polarity: CharacterTraitPolarity;
  /** 1 (a hint) to 5 (defining). Null = not tagged. */
  intensity: number | null;
  /** Opaque link to another trait of the same character that this
   *  one pulls against; "" when none. One direction is enough —
   *  the pair is reported once either way. */
  tensionWithId: string;
  note: string;
  updatedAt: number;
}

const cleanTraitDimension = (raw: unknown): CharacterTraitDimension =>
  CHARACTER_TRAIT_DIMENSIONS.includes(raw as CharacterTraitDimension)
    ? (raw as CharacterTraitDimension) : "unspecified";
const cleanTraitPolarity = (raw: unknown): CharacterTraitPolarity =>
  CHARACTER_TRAIT_POLARITIES.includes(raw as CharacterTraitPolarity)
    ? (raw as CharacterTraitPolarity) : "unspecified";

/** Sanitize untrusted data. Null = unusable (no id, no character,
 *  or no label). A tension link pointing at the trait itself is
 *  cleared: a trait cannot pull against itself. */
export function sanitizeCharacterTrait(raw: unknown): CharacterTrait | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const characterId = cleanId(raw.characterId);
  const label = cleanText(raw.label, 120);
  if (!id || !characterId || !label) return null;
  const tensionWithId = cleanId(raw.tensionWithId);
  return {
    id,
    characterId,
    label,
    dimension: cleanTraitDimension(raw.dimension),
    polarity: cleanTraitPolarity(raw.polarity),
    intensity: clampCharacterTraitIntensity(raw.intensity),
    tensionWithId: tensionWithId === id ? "" : tensionWithId,
    note: cleanText(raw.note, 280),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** Sanitize a list; duplicate ids keep the later record. Capped. */
export function sanitizeCharacterTraits(raw: unknown): CharacterTrait[] {
  if (!Array.isArray(raw)) return [];
  const byId = new Map<string, CharacterTrait>();
  for (const item of raw) {
    const trait = sanitizeCharacterTrait(item);
    if (trait) byId.set(trait.id, trait);
  }
  return [...byId.values()].slice(0, MAX_CHARACTER_TRAITS);
}

/** Insert or replace a trait by id. Pure; invalid input is a no-op. */
export function upsertCharacterTrait(
  traits: readonly CharacterTrait[],
  raw: unknown,
): { ok: boolean; traits: CharacterTrait[] } {
  const trait = sanitizeCharacterTrait(raw);
  if (!trait) return { ok: false, traits: [...traits] };
  const rest = traits.filter((t) => t.id !== trait.id);
  if (rest.length >= MAX_CHARACTER_TRAITS) {
    return { ok: false, traits: [...traits] };
  }
  return { ok: true, traits: [...rest, trait] };
}

export function removeCharacterTrait(
  traits: readonly CharacterTrait[],
  traitId: string,
): CharacterTrait[] {
  return traits.filter((t) => t.id !== traitId);
}

export function characterTraitById(
  traits: readonly CharacterTrait[],
  traitId: string,
): CharacterTrait | null {
  return traits.find((t) => t.id === traitId) ?? null;
}

export function characterTraitsFor(
  traits: readonly CharacterTrait[],
  characterId: string,
): CharacterTrait[] {
  return traits.filter((t) => t.characterId === characterId);
}

export interface PrunedCharacterTraits {
  traits: CharacterTrait[];
  pruned: number;
}

/** Drop traits pointing at deleted characters; reports the count.
 *  Tension links to pruned traits are left as-is and simply stop
 *  resolving (the analysis counts only pairs it can see). */
export function pruneCharacterTraits(
  traits: readonly CharacterTrait[],
  characterIds: readonly string[],
): PrunedCharacterTraits {
  const characters = new Set(characterIds);
  const kept = traits.filter((t) => characters.has(t.characterId));
  return { traits: kept, pruned: traits.length - kept.length };
}

export interface CharacterContradictionPair {
  /** The two trait ids, sorted, so a pair has one canonical form. */
  traitIds: [string, string];
  labels: [string, string];
  /** "declared-tension": the writer linked them. "same-label":
   *  one label carried at opposite polarity (strength vs flaw). */
  via: "declared-tension" | "same-label";
}

/** Contradiction pairs among one character's traits. A declared
 *  tension link counts once whichever side declares it, and only
 *  when both traits belong to this character. Same-label pairs
 *  require the normalized labels to match and the polarities to
 *  be strength versus flaw — double-edged already says both, so
 *  it never pairs this way. A pair found both ways is reported
 *  once, as declared-tension (the writer said so explicitly). */
export function characterContradictionPairs(
  traits: readonly CharacterTrait[],
): CharacterContradictionPair[] {
  const byId = new Map(traits.map((t) => [t.id, t]));
  const pairs = new Map<string, CharacterContradictionPair>();
  const addPair = (
    a: CharacterTrait,
    b: CharacterTrait,
    via: CharacterContradictionPair["via"],
  ) => {
    const [first, second] = a.id < b.id ? [a, b] : [b, a];
    const key = `${first.id}|${second.id}`;
    const existing = pairs.get(key);
    if (!existing || via === "declared-tension") {
      pairs.set(key, {
        traitIds: [first.id, second.id],
        labels: [first.label, second.label],
        via,
      });
    }
  };
  for (const trait of traits) {
    if (!trait.tensionWithId) continue;
    const other = byId.get(trait.tensionWithId);
    if (other && other.characterId === trait.characterId) {
      addPair(trait, other, "declared-tension");
    }
  }
  for (let i = 0; i < traits.length; i++) {
    for (let j = i + 1; j < traits.length; j++) {
      const a = traits[i];
      const b = traits[j];
      if (a.characterId !== b.characterId) continue;
      if (characterNameKey(a.label) !== characterNameKey(b.label)) continue;
      const opposite =
        (a.polarity === "strength" && b.polarity === "flaw") ||
        (a.polarity === "flaw" && b.polarity === "strength");
      if (opposite) addPair(a, b, "same-label");
    }
  }
  return [...pairs.values()].sort((a, b) =>
    a.traitIds[0].localeCompare(b.traitIds[0]) ||
    a.traitIds[1].localeCompare(b.traitIds[1]));
}

/* ------------------------------------------------------------------ */
/* Bonds (directional ties)                                            */
/* ------------------------------------------------------------------ */

export interface CharacterBond {
  id: string;
  /** The side the tie is declared from. */
  fromId: string;
  toId: string;
  kind: CharacterBondKind;
  /** The writer's name for the tie ("sisters in all but blood"). */
  label: string;
  /** -5 (cold) to +5 (warm), as fromId feels it. Null = untagged. */
  warmth: number | null;
  /** -5 (toId holds it) to +5 (fromId holds it). Null = untagged. */
  power: number | null;
  /** The tie itself is concealed in the story. */
  hidden: boolean;
  note: string;
  updatedAt: number;
}

const cleanBondKind = (raw: unknown): CharacterBondKind =>
  CHARACTER_BOND_KINDS.includes(raw as CharacterBondKind)
    ? (raw as CharacterBondKind) : "unspecified";

/** Sanitize untrusted data. Null = unusable (no id, a missing
 *  side, or a bond from a character to themselves — self-regard
 *  belongs in the facets, not the bond graph). */
export function sanitizeCharacterBond(raw: unknown): CharacterBond | null {
  if (!isRecord(raw)) return null;
  const id = cleanId(raw.id);
  const fromId = cleanId(raw.fromId);
  const toId = cleanId(raw.toId);
  if (!id || !fromId || !toId || fromId === toId) return null;
  return {
    id,
    fromId,
    toId,
    kind: cleanBondKind(raw.kind),
    label: cleanText(raw.label, 160),
    warmth: clampCharacterBondScale(raw.warmth),
    power: clampCharacterBondScale(raw.power),
    hidden: raw.hidden === true,
    note: cleanText(raw.note, 280),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

/** One bond per ordered pair: a second declaration from the same
 *  side to the same side replaces the first (later record wins),
 *  while the reverse direction is a separate bond. Duplicate
 *  ids likewise keep the later record. Capped. */
export function sanitizeCharacterBonds(raw: unknown): CharacterBond[] {
  if (!Array.isArray(raw)) return [];
  const byPair = new Map<string, CharacterBond>();
  const seenIds = new Map<string, string>();
  for (const item of raw) {
    const bond = sanitizeCharacterBond(item);
    if (!bond) continue;
    const pairKey = `${bond.fromId}|${bond.toId}`;
    const previousPair = seenIds.get(bond.id);
    if (previousPair && previousPair !== pairKey) {
      byPair.delete(previousPair);
    }
    byPair.set(pairKey, bond);
    seenIds.set(bond.id, pairKey);
  }
  return [...byPair.values()].slice(0, MAX_CHARACTER_BONDS);
}

/** Insert or replace a bond (by id, and by ordered pair). Pure;
 *  invalid input is a no-op. */
export function upsertCharacterBond(
  bonds: readonly CharacterBond[],
  raw: unknown,
): { ok: boolean; bonds: CharacterBond[] } {
  const bond = sanitizeCharacterBond(raw);
  if (!bond) return { ok: false, bonds: [...bonds] };
  const rest = bonds.filter(
    (b) => b.id !== bond.id &&
      !(b.fromId === bond.fromId && b.toId === bond.toId));
  if (rest.length >= MAX_CHARACTER_BONDS) {
    return { ok: false, bonds: [...bonds] };
  }
  return { ok: true, bonds: [...rest, bond] };
}

export function removeCharacterBond(
  bonds: readonly CharacterBond[],
  bondId: string,
): CharacterBond[] {
  return bonds.filter((b) => b.id !== bondId);
}

export function characterBondById(
  bonds: readonly CharacterBond[],
  bondId: string,
): CharacterBond | null {
  return bonds.find((b) => b.id === bondId) ?? null;
}

/** The bond declared from one character toward another, or null. */
export function characterBondBetween(
  bonds: readonly CharacterBond[],
  fromId: string,
  toId: string,
): CharacterBond | null {
  return bonds.find((b) => b.fromId === fromId && b.toId === toId) ?? null;
}

export function characterBondsFrom(
  bonds: readonly CharacterBond[],
  characterId: string,
): CharacterBond[] {
  return bonds.filter((b) => b.fromId === characterId);
}

export function characterBondsTo(
  bonds: readonly CharacterBond[],
  characterId: string,
): CharacterBond[] {
  return bonds.filter((b) => b.toId === characterId);
}

export interface PrunedCharacterBonds {
  bonds: CharacterBond[];
  pruned: number;
  /** Pruned because the fromId character no longer exists. */
  orphanFromCount: number;
  /** Pruned because the toId character no longer exists. A bond
   *  missing both counts once, under orphanFromCount. */
  orphanToCount: number;
}

/** Drop bonds pointing at deleted characters; reports counts. */
export function pruneCharacterBonds(
  bonds: readonly CharacterBond[],
  characterIds: readonly string[],
): PrunedCharacterBonds {
  const characters = new Set(characterIds);
  const kept: CharacterBond[] = [];
  let orphanFromCount = 0;
  let orphanToCount = 0;
  for (const bond of bonds) {
    if (!characters.has(bond.fromId)) { orphanFromCount++; continue; }
    if (!characters.has(bond.toId)) { orphanToCount++; continue; }
    kept.push(bond);
  }
  return {
    bonds: kept,
    pruned: bonds.length - kept.length,
    orphanFromCount,
    orphanToCount,
  };
}

/* ------------------------------------------------------------------ */
/* Sections in document order                                          */
/* ------------------------------------------------------------------ */

export interface CharacterSectionRef {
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

export function sanitizeCharacterSection(
  raw: unknown,
): CharacterSectionRef | null {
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

export interface SanitizedCharacterSections {
  sections: CharacterSectionRef[];
  /** Ids that appeared more than once; the first occurrence is
   *  kept, because document order is positional. */
  duplicateIds: string[];
  /** Entries dropped as unusable (no id). */
  dropped: number;
}

export function sanitizeCharacterSections(
  raw: unknown,
): SanitizedCharacterSections {
  if (!Array.isArray(raw)) {
    return { sections: [], duplicateIds: [], dropped: 0 };
  }
  const sections: CharacterSectionRef[] = [];
  const seen = new Set<string>();
  const duplicateIds: string[] = [];
  let dropped = 0;
  for (const item of raw) {
    const section = sanitizeCharacterSection(item);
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
export interface CharacterSectionSource {
  id: string;
  title?: string;
  chapterId?: string | null;
  kind?: string;
}

export function characterSectionsFromSections(
  sections: readonly CharacterSectionSource[],
  wordCounts: Readonly<Record<string, number>> = {},
): CharacterSectionRef[] {
  return sanitizeCharacterSections(sections.map((section) => ({
    id: section.id,
    title: section.title ?? "",
    chapterId: section.chapterId ?? "",
    kind: section.kind ?? "",
    wordCount: wordCounts[section.id] ?? null,
  }))).sections;
}

/** Which document third an index falls in, by section count. */
export const characterSegmentOf = (
  index: number,
  sectionCount: number,
): 0 | 1 | 2 => {
  if (sectionCount <= 0) return 0;
  const third = Math.floor((index * 3) / sectionCount);
  return Math.max(0, Math.min(2, third)) as 0 | 1 | 2;
};

/* ------------------------------------------------------------------ */
/* Appearances (writer-tagged evidence, one per character/section)     */
/* ------------------------------------------------------------------ */

export interface CharacterAppearance {
  characterId: string;
  sectionId: string;
  presence: CharacterPresenceMode;
  sceneFunction: CharacterSceneFunction;
  /** 0 (pure exterior) to 3 (deep interior). Null = not tagged. */
  interiority: number | null;
  prominence: CharacterProminence;
  /** Traits of this character the writer judges shown here. Ids
   *  that resolve to no trait (or another character's trait) are
   *  counted as dangling in the analysis, never silently dropped
   *  from the record. */
  shownTraitIds: string[];
  /** Facets the writer judges revealed or exercised here. */
  revealedFacets: CharacterFacetId[];
  note: string;
  /** Optional evidence excerpt the writer pinned to the tag.
   *  Stored as given (whitespace-collapsed); never searched. */
  evidence: string;
  updatedAt: number;
}

const cleanPresence = (raw: unknown): CharacterPresenceMode =>
  CHARACTER_PRESENCE_MODES.includes(raw as CharacterPresenceMode)
    ? (raw as CharacterPresenceMode) : "unspecified";
const cleanSceneFunction = (raw: unknown): CharacterSceneFunction =>
  CHARACTER_SCENE_FUNCTIONS.includes(raw as CharacterSceneFunction)
    ? (raw as CharacterSceneFunction) : "unspecified";

const cleanFacetList = (raw: unknown): CharacterFacetId[] => {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<CharacterFacetId>();
  for (const item of raw) {
    if (isFacetId(item)) seen.add(item);
  }
  // Checklist order, so equal tags compare equal.
  return CHARACTER_FACETS.filter((f) => seen.has(f));
};

/** Sanitize untrusted data. Null = unusable (no character or
 *  section). Unknown vocabularies become "unspecified", a missing
 *  prominence becomes 2, and interiority clamps to 0–3 or stays
 *  null: the tag's existence is the writer's signal, so a partial
 *  appearance is kept rather than dropped. */
export function sanitizeCharacterAppearance(
  raw: unknown,
): CharacterAppearance | null {
  if (!isRecord(raw)) return null;
  const characterId = cleanId(raw.characterId);
  const sectionId = cleanId(raw.sectionId);
  if (!characterId || !sectionId) return null;
  return {
    characterId,
    sectionId,
    presence: cleanPresence(raw.presence),
    sceneFunction: cleanSceneFunction(raw.sceneFunction),
    interiority: clampCharacterInteriority(raw.interiority),
    prominence: clampCharacterProminence(raw.prominence) ?? 2,
    shownTraitIds: cleanIdList(raw.shownTraitIds, MAX_CHARACTER_LINKS),
    revealedFacets: cleanFacetList(raw.revealedFacets),
    note: cleanText(raw.note, 280),
    evidence: cleanText(raw.evidence, 500),
    updatedAt: cleanTs(raw.updatedAt),
  };
}

export const characterAppearanceKey = (
  appearance: Pick<CharacterAppearance, "characterId" | "sectionId">,
): string => `${appearance.characterId}|${appearance.sectionId}`;

/** Sanitize a list; one appearance per character+section, later
 *  record wins (it is the more recent edit). Order follows first
 *  appearance. */
export function sanitizeCharacterAppearances(
  raw: unknown,
): CharacterAppearance[] {
  if (!Array.isArray(raw)) return [];
  const byKey = new Map<string, CharacterAppearance>();
  for (const item of raw) {
    const appearance = sanitizeCharacterAppearance(item);
    if (appearance) byKey.set(characterAppearanceKey(appearance), appearance);
  }
  return [...byKey.values()];
}

/** Insert or replace one appearance. Pure; invalid input is a no-op. */
export function upsertCharacterAppearance(
  appearances: readonly CharacterAppearance[],
  raw: unknown,
): { ok: boolean; appearances: CharacterAppearance[] } {
  const appearance = sanitizeCharacterAppearance(raw);
  if (!appearance) return { ok: false, appearances: [...appearances] };
  const rest = appearances.filter(
    (a) => characterAppearanceKey(a) !== characterAppearanceKey(appearance));
  return { ok: true, appearances: [...rest, appearance] };
}

export function removeCharacterAppearance(
  appearances: readonly CharacterAppearance[],
  characterId: string,
  sectionId: string,
): CharacterAppearance[] {
  return appearances.filter(
    (a) => !(a.characterId === characterId && a.sectionId === sectionId));
}

/** The writer's appearance tag for one character in one section. */
export function characterAppearanceFor(
  appearances: readonly CharacterAppearance[],
  characterId: string,
  sectionId: string,
): CharacterAppearance | null {
  return appearances.find(
    (a) => a.characterId === characterId && a.sectionId === sectionId)
    ?? null;
}

export function characterAppearancesFor(
  appearances: readonly CharacterAppearance[],
  characterId: string,
): CharacterAppearance[] {
  return appearances.filter((a) => a.characterId === characterId);
}

export function characterAppearancesInSection(
  appearances: readonly CharacterAppearance[],
  sectionId: string,
): CharacterAppearance[] {
  return appearances.filter((a) => a.sectionId === sectionId);
}

export interface PrunedCharacterAppearances {
  appearances: CharacterAppearance[];
  pruned: number;
  /** Pruned because the character no longer exists. */
  orphanCharacterCount: number;
  /** Pruned because the section no longer exists. A tag missing
   *  both counts once, under orphanCharacterCount. */
  orphanSectionCount: number;
}

/** Drop appearance tags pointing at deleted characters/sections. */
export function pruneCharacterAppearances(
  appearances: readonly CharacterAppearance[],
  characterIds: readonly string[],
  sectionIds: readonly string[],
): PrunedCharacterAppearances {
  const characters = new Set(characterIds);
  const sections = new Set(sectionIds);
  const kept: CharacterAppearance[] = [];
  let orphanCharacterCount = 0;
  let orphanSectionCount = 0;
  for (const appearance of appearances) {
    if (!characters.has(appearance.characterId)) {
      orphanCharacterCount++;
      continue;
    }
    if (!sections.has(appearance.sectionId)) {
      orphanSectionCount++;
      continue;
    }
    kept.push(appearance);
  }
  return {
    appearances: kept,
    pruned: appearances.length - kept.length,
    orphanCharacterCount,
    orphanSectionCount,
  };
}

/* ------------------------------------------------------------------ */
/* Whole-cast analysis                                                 */
/* ------------------------------------------------------------------ */

export interface CharacterReturn {
  sectionId: string;
  sectionIndex: number;
  /** Whole sections absent immediately before this appearance. */
  absentSections: number;
}

export interface CharacterRun {
  startSectionId: string;
  endSectionId: string;
  startIndex: number;
  endIndex: number;
  /** Consecutive sections tagged, start and end included. */
  length: number;
}

export interface CharacterCoStar {
  characterId: string;
  /** Sections where both were directly present. */
  sharedSections: number;
  /** shared / union of the two direct-presence section sets. */
  jaccard: number;
}

export interface CharacterTrack {
  characterId: string;
  name: string;
  role: CharacterRole;
  status: CharacterStatus;
  /* Declared facets */
  declaredFacets: CharacterFacetId[];
  undeclaredFacets: CharacterFacetId[];
  /** declared / 13. A checklist share, not a grade. */
  facetCompleteness: number;
  facetsByDimension: CharacterFacetChecklist["byDimension"];
  /* Traits */
  traitCount: number;
  traitDimensionMix: CharacterMixEntry<CharacterTraitDimension>[];
  traitPolarityMix: CharacterMixEntry<CharacterTraitPolarity>[];
  intensityTaggedCount: number;
  meanIntensity: number | null;
  doubleEdgedCount: number;
  contradictionPairs: CharacterContradictionPair[];
  /** Traits shown in at least one appearance tag. */
  evidencedTraitIds: string[];
  /** Declared traits never shown on the page (as tagged). */
  unevidencedTraitIds: string[];
  /** evidenced / traitCount; null when no traits are declared. */
  traitEvidenceShare: number | null;
  /** Shown-trait ids that resolve to no trait of this character. */
  danglingShownTraitCount: number;
  /* Appearances */
  appearanceCount: number;
  presenceMix: CharacterMixEntry<CharacterPresenceMode>[];
  presenceGroupCounts: Record<CharacterPresenceGroup, number>;
  /** direct / appearanceCount (0 when never tagged). */
  directShare: number;
  povCount: number;
  povShare: number;
  functionMix: CharacterMixEntry<CharacterSceneFunction>[];
  interiorityTaggedCount: number;
  meanInteriority: number | null;
  maxInteriority: number | null;
  meanProminence: number | null;
  firstSectionIndex: number | null;
  lastSectionIndex: number | null;
  /** first/last index as 0..1 of the document (single section = 0). */
  firstPosition: number | null;
  lastPosition: number | null;
  /** Sections from first to last appearance inclusive; 0 if none. */
  spreadSections: number;
  /** appearanceCount / sectionCount. */
  coverageShare: number;
  /** Whole sections before the first / after the last appearance. */
  leadingAbsence: number | null;
  trailingAbsence: number | null;
  /** Longest whole-section absence between two appearances;
   *  null with fewer than two appearances. */
  longestInternalAbsence: number | null;
  returns: CharacterReturn[];
  runs: CharacterRun[];
  /** Appearances per document third (by section count). */
  segmentCounts: [number, number, number];
  segmentShares: [number, number, number];
  /** Distinct non-empty chapter ids among appearance sections. */
  chaptersPresent: string[];
  /** Facets revealed in at least one appearance, checklist order. */
  revealedFacets: CharacterFacetId[];
  /** Declared facets never revealed on the page (as tagged). */
  declaredUnrevealedFacets: CharacterFacetId[];
  /** Revealed facets the profile does not declare — the page
   *  knows something the profile has not caught up with. */
  revealedUndeclaredFacets: CharacterFacetId[];
  /** revealed-and-declared / declared; null when none declared. */
  facetRevealShare: number | null;
  /** Share of the book's words in sections this character is
   *  tagged in. Exposure, not a partition: a section counts
   *  toward every character tagged in it. Null unless every
   *  section carries a word count and the total is positive. */
  wordShare: number | null;
  /* Bonds */
  bondOutCount: number;
  bondInCount: number;
  /** Outgoing bonds whose reverse direction is also declared. */
  reciprocatedBondCount: number;
  oneWayBondCount: number;
  hiddenBondOutCount: number;
  bondKindMix: CharacterMixEntry<CharacterBondKind>[];
  meanWarmthGiven: number | null;
  meanWarmthReceived: number | null;
  meanPowerGiven: number | null;
  /* Company */
  coStars: CharacterCoStar[];
}

export interface CharacterSectionProfile {
  sectionId: string;
  sectionIndex: number;
  /** Characters tagged in this section, in profile order. */
  characterIds: string[];
  /** Of those, the directly present ones (pov/on-page/dialogue). */
  directCharacterIds: string[];
  povCharacterIds: string[];
  appearanceCount: number;
}

export interface CharacterCoAppearancePair {
  aId: string;
  bId: string;
  sharedSections: number;
  jaccard: number;
}

export interface CharacterBondPair {
  /** The two character ids, sorted; ab is aId → bId. */
  aId: string;
  bId: string;
  mutual: boolean;
  /** Kind declared in each direction; null when undeclared. */
  kindAB: CharacterBondKind | null;
  kindBA: CharacterBondKind | null;
  /** |warmthAB − warmthBA| when both are tagged, else null. */
  warmthGap: number | null;
  /** warmthGap at or above the asymmetry threshold. */
  warmthAsymmetric: boolean;
  /** warmthAB + warmthBA is not meaningful; power is: the two
   *  directions' power tags summed. Near zero, both sides agree
   *  who holds the power; far from zero, they disagree. Null
   *  unless both directions tag power. */
  powerMirrorResidual: number | null;
  hiddenEitherDirection: boolean;
}

export interface CharacterConcentration {
  /** Shannon entropy of appearance counts, in bits. */
  entropyBits: number;
  /** entropy / log2(characters with appearances); 0 when fewer
   *  than two characters appear. 1 = perfectly even spread. */
  normalizedEntropy: number;
  /** 2^entropy: the cast size the spread behaves like. */
  effectiveCharacterCount: number;
  topCharacterId: string | null;
  topShare: number;
  appearingCharacterCount: number;
}

export interface AnalyzeCharacterDepthOptions {
  /** Absence (whole sections) at or above which a reappearance
   *  counts as a return. Default 2; values below 1 use 1. */
  returnAbsentSections?: number;
  /** Warmth gap at or above which a bond pair reads asymmetric.
   *  Default 3. */
  warmthAsymmetryGap?: number;
  /** Minimum shared direct sections for a co-appearance pair to
   *  be listed. Default 1. (Isolation always uses 1.) */
  coAppearanceMinSections?: number;
}

export interface CharacterDepthAnalysis {
  characterCount: number;
  activeCharacterCount: number;
  traitCount: number;
  bondCount: number;
  appearanceCount: number;
  sectionCount: number;
  taggedSectionCount: number;
  /** taggedSectionCount / sectionCount. */
  sectionCoverageShare: number;
  /** Records dropped from the derivations because a character or
   *  section they point at does not exist. Counted, never hidden. */
  orphanTraitCount: number;
  orphanBondCount: number;
  orphanAppearanceCharacterCount: number;
  orphanAppearanceSectionCount: number;
  danglingShownTraitCount: number;
  /** Name/alias keys claimed by more than one character. */
  duplicateNameKeys: { key: string; characterIds: string[] }[];
  roleTable: CharacterMixEntry<CharacterRole>[];
  statusTable: CharacterMixEntry<CharacterStatus>[];
  presenceTable: CharacterMixEntry<CharacterPresenceMode>[];
  functionTable: CharacterMixEntry<CharacterSceneFunction>[];
  /** How many characters declare each facet. */
  facetDeclarationTable: {
    facetId: CharacterFacetId;
    dimension: CharacterFacetDimension;
    declaredBy: number;
    share: number;
  }[];
  concentration: CharacterConcentration;
  coAppearancePairs: CharacterCoAppearancePair[];
  bondPairs: CharacterBondPair[];
  mutualBondPairCount: number;
  oneWayBondPairCount: number;
  /** No bonds either way and never directly present with anyone. */
  isolatedCharacterIds: string[];
  neverAppearingIds: string[];
  /** Tagged, but never directly present (talked about, remembered,
   *  written — never in the room). */
  indirectOnlyIds: string[];
  tracks: CharacterTrack[];
  sections: CharacterSectionProfile[];
  notes: CharacterDepthNote[];
}

const cleanOptionInt = (
  raw: number | undefined,
  fallback: number,
  min: number,
): number =>
  typeof raw === "number" && Number.isFinite(raw)
    ? Math.max(min, Math.trunc(raw)) : fallback;

const cleanOptionNumber = (
  raw: number | undefined,
  fallback: number,
  min: number,
): number =>
  typeof raw === "number" && Number.isFinite(raw)
    ? Math.max(min, raw) : fallback;

/** Derive the whole-cast picture from declared profiles, traits,
 *  bonds, writer-tagged appearances, and sections in document
 *  order. All inputs are sanitized first; records pointing at
 *  missing characters/sections are excluded from derivations and
 *  counted in the orphan fields. Tracks follow profile input
 *  order. Pure and deterministic. */
export function analyzeCharacterDepth(
  profiles: readonly CharacterProfile[],
  traits: readonly CharacterTrait[],
  bonds: readonly CharacterBond[],
  appearances: readonly CharacterAppearance[],
  sections: readonly CharacterSectionRef[],
  options: AnalyzeCharacterDepthOptions = {},
): CharacterDepthAnalysis {
  const returnAbsent = cleanOptionInt(
    options.returnAbsentSections,
    DEFAULT_CHARACTER_RETURN_ABSENT_SECTIONS, 1);
  const warmthGapThreshold = cleanOptionNumber(
    options.warmthAsymmetryGap,
    DEFAULT_CHARACTER_WARMTH_ASYMMETRY_GAP, 0);
  const coMin = cleanOptionInt(options.coAppearanceMinSections, 1, 1);

  const cleanProfiles = sanitizeCharacterProfiles(profiles);
  const profileIds = new Set(cleanProfiles.map((p) => p.id));
  const cleanSections = sanitizeCharacterSections(sections);
  const sectionList = cleanSections.sections;
  const sectionIndex = new Map(sectionList.map((s, i) => [s.id, i]));
  const sectionCount = sectionList.length;

  const allTraits = sanitizeCharacterTraits(traits);
  const validTraits = allTraits.filter((t) => profileIds.has(t.characterId));
  const allBonds = sanitizeCharacterBonds(bonds);
  const validBonds = allBonds.filter(
    (b) => profileIds.has(b.fromId) && profileIds.has(b.toId));
  const allAppearances = sanitizeCharacterAppearances(appearances);
  const validAppearances: CharacterAppearance[] = [];
  let orphanAppearanceCharacterCount = 0;
  let orphanAppearanceSectionCount = 0;
  for (const appearance of allAppearances) {
    if (!profileIds.has(appearance.characterId)) {
      orphanAppearanceCharacterCount++;
      continue;
    }
    if (!sectionIndex.has(appearance.sectionId)) {
      orphanAppearanceSectionCount++;
      continue;
    }
    validAppearances.push(appearance);
  }

  const traitsByCharacter = new Map<string, CharacterTrait[]>();
  for (const trait of validTraits) {
    const list = traitsByCharacter.get(trait.characterId) ?? [];
    list.push(trait);
    traitsByCharacter.set(trait.characterId, list);
  }
  const appearancesByCharacter = new Map<string, CharacterAppearance[]>();
  for (const appearance of validAppearances) {
    const list = appearancesByCharacter.get(appearance.characterId) ?? [];
    list.push(appearance);
    appearancesByCharacter.set(appearance.characterId, list);
  }
  for (const list of appearancesByCharacter.values()) {
    list.sort((a, b) =>
      (sectionIndex.get(a.sectionId) ?? 0) -
      (sectionIndex.get(b.sectionId) ?? 0));
  }

  /* Direct-presence section sets, for co-appearance. */
  const directSections = new Map<string, Set<string>>();
  for (const profile of cleanProfiles) {
    directSections.set(profile.id, new Set());
  }
  for (const appearance of validAppearances) {
    if (characterPresenceGroup(appearance.presence) === "direct") {
      directSections.get(appearance.characterId)?.add(appearance.sectionId);
    }
  }
  const allCoPairs: CharacterCoAppearancePair[] = [];
  for (let i = 0; i < cleanProfiles.length; i++) {
    for (let j = i + 1; j < cleanProfiles.length; j++) {
      const a = cleanProfiles[i];
      const b = cleanProfiles[j];
      const aSet = directSections.get(a.id) ?? new Set<string>();
      const bSet = directSections.get(b.id) ?? new Set<string>();
      let shared = 0;
      for (const sectionId of aSet) if (bSet.has(sectionId)) shared++;
      if (shared === 0) continue;
      const union = aSet.size + bSet.size - shared;
      const [aId, bId] = a.id < b.id ? [a.id, b.id] : [b.id, a.id];
      allCoPairs.push({
        aId, bId,
        sharedSections: shared,
        jaccard: share(shared, union),
      });
    }
  }
  allCoPairs.sort((x, y) =>
    y.sharedSections - x.sharedSections ||
    x.aId.localeCompare(y.aId) || x.bId.localeCompare(y.bId));
  const coAppearancePairs = allCoPairs.filter(
    (pair) => pair.sharedSections >= coMin);
  const coStarsByCharacter = new Map<string, CharacterCoStar[]>();
  for (const pair of coAppearancePairs) {
    const forA = coStarsByCharacter.get(pair.aId) ?? [];
    forA.push({
      characterId: pair.bId,
      sharedSections: pair.sharedSections,
      jaccard: pair.jaccard,
    });
    coStarsByCharacter.set(pair.aId, forA);
    const forB = coStarsByCharacter.get(pair.bId) ?? [];
    forB.push({
      characterId: pair.aId,
      sharedSections: pair.sharedSections,
      jaccard: pair.jaccard,
    });
    coStarsByCharacter.set(pair.bId, forB);
  }
  for (const list of coStarsByCharacter.values()) {
    list.sort((x, y) =>
      y.sharedSections - x.sharedSections ||
      x.characterId.localeCompare(y.characterId));
  }

  /* Bond pairs. */
  const bondByDirection = new Map<string, CharacterBond>();
  for (const bond of validBonds) {
    bondByDirection.set(`${bond.fromId}|${bond.toId}`, bond);
  }
  const pairKeys = new Set<string>();
  for (const bond of validBonds) {
    const [aId, bId] = bond.fromId < bond.toId
      ? [bond.fromId, bond.toId] : [bond.toId, bond.fromId];
    pairKeys.add(`${aId}|${bId}`);
  }
  const bondPairs: CharacterBondPair[] = [...pairKeys].sort().map((key) => {
    const [aId, bId] = key.split("|");
    const ab = bondByDirection.get(`${aId}|${bId}`) ?? null;
    const ba = bondByDirection.get(`${bId}|${aId}`) ?? null;
    const warmthGap = ab?.warmth != null && ba?.warmth != null
      ? round2(Math.abs(ab.warmth - ba.warmth)) : null;
    return {
      aId,
      bId,
      mutual: !!ab && !!ba,
      kindAB: ab?.kind ?? null,
      kindBA: ba?.kind ?? null,
      warmthGap,
      warmthAsymmetric:
        warmthGap !== null && warmthGap >= warmthGapThreshold,
      powerMirrorResidual: ab?.power != null && ba?.power != null
        ? round2(ab.power + ba.power) : null,
      hiddenEitherDirection: !!(ab?.hidden || ba?.hidden),
    };
  });

  /* Word share denominator, only with complete counts. */
  const totalWords = sectionList.every((s) => s.wordCount !== null)
    ? sectionList.reduce((sum, s) => sum + (s.wordCount ?? 0), 0)
    : null;

  let danglingShownTraitTotal = 0;
  const tracks: CharacterTrack[] = cleanProfiles.map((profile) => {
    const checklist = characterFacetChecklist(profile);
    const ownTraits = traitsByCharacter.get(profile.id) ?? [];
    const ownTraitIds = new Set(ownTraits.map((t) => t.id));
    const ownAppearances = appearancesByCharacter.get(profile.id) ?? [];
    const indices = ownAppearances.map(
      (a) => sectionIndex.get(a.sectionId) ?? 0);

    const shownTraitIds = new Set<string>();
    let danglingShownTraitCount = 0;
    for (const appearance of ownAppearances) {
      for (const traitId of appearance.shownTraitIds) {
        if (ownTraitIds.has(traitId)) shownTraitIds.add(traitId);
        else danglingShownTraitCount++;
      }
    }
    danglingShownTraitTotal += danglingShownTraitCount;
    const evidencedTraitIds = ownTraits
      .filter((t) => shownTraitIds.has(t.id)).map((t) => t.id);
    const unevidencedTraitIds = ownTraits
      .filter((t) => !shownTraitIds.has(t.id)).map((t) => t.id);

    const revealedSet = new Set<CharacterFacetId>();
    for (const appearance of ownAppearances) {
      for (const facet of appearance.revealedFacets) revealedSet.add(facet);
    }
    const revealedFacets = CHARACTER_FACETS.filter((f) => revealedSet.has(f));
    const declaredSet = new Set(checklist.present);
    const declaredUnrevealedFacets = checklist.present.filter(
      (f) => !revealedSet.has(f));
    const revealedUndeclaredFacets = revealedFacets.filter(
      (f) => !declaredSet.has(f));

    const presenceGroupCounts: Record<CharacterPresenceGroup, number> = {
      direct: 0, mediated: 0, indirect: 0, unspecified: 0,
    };
    for (const appearance of ownAppearances) {
      presenceGroupCounts[characterPresenceGroup(appearance.presence)]++;
    }
    const povCount = ownAppearances.filter(
      (a) => a.presence === "pov").length;
    const interiorities = ownAppearances
      .map((a) => a.interiority)
      .filter((v): v is number => v !== null);

    const returns: CharacterReturn[] = [];
    const runs: CharacterRun[] = [];
    let longestInternalAbsence: number | null = null;
    for (let i = 0; i < indices.length; i++) {
      if (i > 0) {
        const absent = indices[i] - indices[i - 1] - 1;
        longestInternalAbsence = longestInternalAbsence === null
          ? absent : Math.max(longestInternalAbsence, absent);
        if (absent >= returnAbsent) {
          returns.push({
            sectionId: ownAppearances[i].sectionId,
            sectionIndex: indices[i],
            absentSections: absent,
          });
        }
      }
      const lastRun = runs[runs.length - 1];
      if (lastRun && indices[i] === lastRun.endIndex + 1) {
        lastRun.endIndex = indices[i];
        lastRun.endSectionId = ownAppearances[i].sectionId;
        lastRun.length++;
      } else {
        runs.push({
          startSectionId: ownAppearances[i].sectionId,
          endSectionId: ownAppearances[i].sectionId,
          startIndex: indices[i],
          endIndex: indices[i],
          length: 1,
        });
      }
    }

    const segmentCounts: [number, number, number] = [0, 0, 0];
    for (const index of indices) {
      segmentCounts[characterSegmentOf(index, sectionCount)]++;
    }
    const chaptersPresent: string[] = [];
    for (const appearance of ownAppearances) {
      const chapterId =
        sectionList[sectionIndex.get(appearance.sectionId) ?? 0]?.chapterId;
      if (chapterId && !chaptersPresent.includes(chapterId)) {
        chaptersPresent.push(chapterId);
      }
    }

    const bondsOut = validBonds.filter((b) => b.fromId === profile.id);
    const bondsIn = validBonds.filter((b) => b.toId === profile.id);
    const reciprocatedBondCount = bondsOut.filter(
      (b) => bondByDirection.has(`${b.toId}|${b.fromId}`)).length;
    const warmthGiven = bondsOut
      .map((b) => b.warmth).filter((v): v is number => v !== null);
    const warmthReceived = bondsIn
      .map((b) => b.warmth).filter((v): v is number => v !== null);
    const powerGiven = bondsOut
      .map((b) => b.power).filter((v): v is number => v !== null);
    const intensities = ownTraits
      .map((t) => t.intensity).filter((v): v is number => v !== null);

    const firstIndex = indices.length ? indices[0] : null;
    const lastIndex = indices.length ? indices[indices.length - 1] : null;
    return {
      characterId: profile.id,
      name: profile.name,
      role: profile.role,
      status: profile.status,
      declaredFacets: checklist.present,
      undeclaredFacets: checklist.missing,
      facetCompleteness: checklist.completeness,
      facetsByDimension: checklist.byDimension,
      traitCount: ownTraits.length,
      traitDimensionMix: mixOf(
        CHARACTER_TRAIT_DIMENSIONS, ownTraits.map((t) => t.dimension)),
      traitPolarityMix: mixOf(
        CHARACTER_TRAIT_POLARITIES, ownTraits.map((t) => t.polarity)),
      intensityTaggedCount: intensities.length,
      meanIntensity: meanOf(intensities),
      doubleEdgedCount: ownTraits.filter(
        (t) => t.polarity === "double-edged").length,
      contradictionPairs: characterContradictionPairs(ownTraits),
      evidencedTraitIds,
      unevidencedTraitIds,
      traitEvidenceShare: ownTraits.length
        ? share(evidencedTraitIds.length, ownTraits.length) : null,
      danglingShownTraitCount,
      appearanceCount: ownAppearances.length,
      presenceMix: mixOf(
        CHARACTER_PRESENCE_MODES, ownAppearances.map((a) => a.presence)),
      presenceGroupCounts,
      directShare: share(
        presenceGroupCounts.direct, ownAppearances.length),
      povCount,
      povShare: share(povCount, ownAppearances.length),
      functionMix: mixOf(
        CHARACTER_SCENE_FUNCTIONS,
        ownAppearances.map((a) => a.sceneFunction)),
      interiorityTaggedCount: interiorities.length,
      meanInteriority: meanOf(interiorities),
      maxInteriority: interiorities.length
        ? Math.max(...interiorities) : null,
      meanProminence: meanOf(ownAppearances.map((a) => a.prominence)),
      firstSectionIndex: firstIndex,
      lastSectionIndex: lastIndex,
      firstPosition: firstIndex === null
        ? null : positionOf(firstIndex, sectionCount),
      lastPosition: lastIndex === null
        ? null : positionOf(lastIndex, sectionCount),
      spreadSections: firstIndex === null || lastIndex === null
        ? 0 : lastIndex - firstIndex + 1,
      coverageShare: share(ownAppearances.length, sectionCount),
      leadingAbsence: firstIndex,
      trailingAbsence: lastIndex === null
        ? null : sectionCount - 1 - lastIndex,
      longestInternalAbsence,
      returns,
      runs,
      segmentCounts,
      segmentShares: [
        share(segmentCounts[0], ownAppearances.length),
        share(segmentCounts[1], ownAppearances.length),
        share(segmentCounts[2], ownAppearances.length),
      ],
      chaptersPresent,
      revealedFacets,
      declaredUnrevealedFacets,
      revealedUndeclaredFacets,
      facetRevealShare: checklist.present.length
        ? share(
          checklist.present.length - declaredUnrevealedFacets.length,
          checklist.present.length)
        : null,
      wordShare: totalWords !== null && totalWords > 0
        ? share(
          ownAppearances.reduce((sum, a) => sum +
            (sectionList[sectionIndex.get(a.sectionId) ?? 0]
              ?.wordCount ?? 0), 0),
          totalWords)
        : null,
      bondOutCount: bondsOut.length,
      bondInCount: bondsIn.length,
      reciprocatedBondCount,
      oneWayBondCount: bondsOut.length - reciprocatedBondCount,
      hiddenBondOutCount: bondsOut.filter((b) => b.hidden).length,
      bondKindMix: mixOf(CHARACTER_BOND_KINDS, bondsOut.map((b) => b.kind)),
      meanWarmthGiven: meanOf(warmthGiven),
      meanWarmthReceived: meanOf(warmthReceived),
      meanPowerGiven: meanOf(powerGiven),
      coStars: coStarsByCharacter.get(profile.id) ?? [],
    };
  });

  /* Section profiles, characters in profile order. */
  const profileOrder = new Map(cleanProfiles.map((p, i) => [p.id, i]));
  const sectionProfiles: CharacterSectionProfile[] =
    sectionList.map((section, index) => {
      const here = validAppearances
        .filter((a) => a.sectionId === section.id)
        .sort((a, b) =>
          (profileOrder.get(a.characterId) ?? 0) -
          (profileOrder.get(b.characterId) ?? 0));
      return {
        sectionId: section.id,
        sectionIndex: index,
        characterIds: here.map((a) => a.characterId),
        directCharacterIds: here
          .filter((a) => characterPresenceGroup(a.presence) === "direct")
          .map((a) => a.characterId),
        povCharacterIds: here
          .filter((a) => a.presence === "pov")
          .map((a) => a.characterId),
        appearanceCount: here.length,
      };
    });
  const taggedSectionCount = sectionProfiles.filter(
    (s) => s.appearanceCount > 0).length;

  /* Duplicate name/alias keys across the cast. */
  const keyOwners = new Map<string, Set<string>>();
  for (const profile of cleanProfiles) {
    for (const label of [profile.name, ...profile.aliases]) {
      const key = characterNameKey(label);
      if (!key) continue;
      const owners = keyOwners.get(key) ?? new Set<string>();
      owners.add(profile.id);
      keyOwners.set(key, owners);
    }
  }
  const duplicateNameKeys = [...keyOwners.entries()]
    .filter(([, owners]) => owners.size > 1)
    .map(([key, owners]) => ({ key, characterIds: [...owners].sort() }))
    .sort((a, b) => a.key.localeCompare(b.key));

  /* Concentration over appearance counts. */
  const appearing = tracks.filter((t) => t.appearanceCount > 0);
  const totalAppearances = validAppearances.length;
  let entropy = 0;
  for (const track of appearing) {
    const p = track.appearanceCount / totalAppearances;
    entropy -= p * Math.log2(p);
  }
  const topTrack = appearing.reduce<CharacterTrack | null>(
    (best, track) =>
      !best || track.appearanceCount > best.appearanceCount ? track : best,
    null);
  const concentration: CharacterConcentration = {
    entropyBits: round4(entropy),
    normalizedEntropy: appearing.length > 1
      ? round4(entropy / Math.log2(appearing.length)) : 0,
    effectiveCharacterCount: round2(Math.pow(2, entropy)),
    topCharacterId: topTrack?.characterId ?? null,
    topShare: topTrack
      ? share(topTrack.appearanceCount, totalAppearances) : 0,
    appearingCharacterCount: appearing.length,
  };

  const bondedIds = new Set<string>();
  for (const bond of validBonds) {
    bondedIds.add(bond.fromId);
    bondedIds.add(bond.toId);
  }
  const coPresentIds = new Set<string>();
  for (const pair of allCoPairs) {
    coPresentIds.add(pair.aId);
    coPresentIds.add(pair.bId);
  }
  const isolatedCharacterIds = cleanProfiles
    .filter((p) => !bondedIds.has(p.id) && !coPresentIds.has(p.id))
    .map((p) => p.id);
  const neverAppearingIds = tracks
    .filter((t) => t.appearanceCount === 0).map((t) => t.characterId);
  const indirectOnlyIds = tracks
    .filter((t) => t.appearanceCount > 0 &&
      t.presenceGroupCounts.direct === 0)
    .map((t) => t.characterId);

  const notes: CharacterDepthNote[] = [];
  const note = (
    code: string,
    severity: "warn" | "info",
    message: string,
    refId: string | null = null,
  ) => notes.push({ code, severity, message, refId });
  if (cleanProfiles.length === 0) {
    note("no-characters", "info",
      "No character profiles are declared yet, so there is no cast to describe.");
  }
  if (sectionCount === 0 && cleanProfiles.length > 0) {
    note("no-sections", "info",
      "No sections were supplied, so presence has nowhere to land.");
  }
  const orphanAppearances =
    orphanAppearanceCharacterCount + orphanAppearanceSectionCount;
  if (orphanAppearances > 0) {
    note("dangling-appearances", "warn",
      `${orphanAppearances} appearance tag(s) point at a missing character or section and were excluded.`);
  }
  const orphanTraits = allTraits.length - validTraits.length;
  if (orphanTraits > 0) {
    note("orphan-traits", "warn",
      `${orphanTraits} trait(s) point at a missing character and were excluded.`);
  }
  const orphanBonds = allBonds.length - validBonds.length;
  if (orphanBonds > 0) {
    note("orphan-bonds", "warn",
      `${orphanBonds} bond(s) point at a missing character and were excluded.`);
  }
  if (danglingShownTraitTotal > 0) {
    note("dangling-shown-traits", "warn",
      `${danglingShownTraitTotal} shown-trait reference(s) resolve to no trait of that character.`);
  }
  for (const duplicate of duplicateNameKeys) {
    note("duplicate-name", "warn",
      `The name or alias "${duplicate.key}" is claimed by ${duplicate.characterIds.length} characters.`,
      duplicate.characterIds[0]);
  }
  if (sectionCount > 0) {
    for (const track of tracks) {
      if (track.appearanceCount === 0 && track.status === "active") {
        note("never-appears", "info",
          `${track.name} is active but has no tagged appearances.`,
          track.characterId);
      }
    }
  }
  const unevidencedTotal = tracks.reduce(
    (sum, t) => sum + t.unevidencedTraitIds.length, 0);
  if (unevidencedTotal > 0) {
    note("unevidenced-traits", "info",
      `${unevidencedTotal} declared trait(s) are never shown in a tagged appearance.`);
  }
  const oneWayPairs = bondPairs.filter((p) => !p.mutual).length;
  if (oneWayPairs > 0) {
    note("one-way-bonds", "info",
      `${oneWayPairs} bond pair(s) are declared from one side only.`);
  }
  for (const pair of bondPairs) {
    if (pair.warmthAsymmetric) {
      note("warmth-asymmetry", "info",
        `Warmth between ${pair.aId} and ${pair.bId} differs by ${pair.warmthGap} between the two directions.`,
        pair.aId);
    }
  }

  return {
    characterCount: cleanProfiles.length,
    activeCharacterCount: cleanProfiles.filter(
      (p) => p.status === "active").length,
    traitCount: validTraits.length,
    bondCount: validBonds.length,
    appearanceCount: totalAppearances,
    sectionCount,
    taggedSectionCount,
    sectionCoverageShare: share(taggedSectionCount, sectionCount),
    orphanTraitCount: orphanTraits,
    orphanBondCount: orphanBonds,
    orphanAppearanceCharacterCount,
    orphanAppearanceSectionCount,
    danglingShownTraitCount: danglingShownTraitTotal,
    duplicateNameKeys,
    roleTable: mixOf(CHARACTER_ROLES, cleanProfiles.map((p) => p.role)),
    statusTable: mixOf(
      CHARACTER_STATUSES, cleanProfiles.map((p) => p.status)),
    presenceTable: mixOf(
      CHARACTER_PRESENCE_MODES, validAppearances.map((a) => a.presence)),
    functionTable: mixOf(
      CHARACTER_SCENE_FUNCTIONS,
      validAppearances.map((a) => a.sceneFunction)),
    facetDeclarationTable: CHARACTER_FACET_DEFS.map((def) => {
      const declaredBy = cleanProfiles.filter(
        (p) => p.facets[def.id].length > 0).length;
      return {
        facetId: def.id,
        dimension: def.dimension,
        declaredBy,
        share: share(declaredBy, cleanProfiles.length),
      };
    }),
    concentration,
    coAppearancePairs,
    bondPairs,
    mutualBondPairCount: bondPairs.filter((p) => p.mutual).length,
    oneWayBondPairCount: oneWayPairs,
    isolatedCharacterIds,
    neverAppearingIds,
    indirectOnlyIds,
    tracks,
    sections: sectionProfiles,
    notes,
  };
}

export function characterTrackFor(
  analysis: CharacterDepthAnalysis,
  characterId: string,
): CharacterTrack | null {
  return analysis.tracks.find((t) => t.characterId === characterId) ?? null;
}

/* ------------------------------------------------------------------ */
/* Group profiles, report, comparison                                  */
/* ------------------------------------------------------------------ */

export interface CharacterGroupProfile {
  /** Chapter id or section kind; "" is the ungrouped bucket. */
  groupId: string;
  sectionCount: number;
  taggedSectionCount: number;
  /** Appearance count per character id (only characters tagged
   *  in this group). */
  characterCounts: Record<string, number>;
  /** Characters tied for the highest count here, in profile
   *  order; empty when untagged. */
  dominantCharacterIds: string[];
}

/** Character presence grouped by chapter or by section kind, in
 *  first-appearance order of the groups. Appearances pointing at
 *  missing characters or sections are excluded. */
export function characterGroupProfiles(
  profiles: readonly CharacterProfile[],
  appearances: readonly CharacterAppearance[],
  sections: readonly CharacterSectionRef[],
  groupBy: "chapter" | "kind",
): CharacterGroupProfile[] {
  const cleanProfiles = sanitizeCharacterProfiles(profiles);
  const profileIds = new Set(cleanProfiles.map((p) => p.id));
  const sectionList = sanitizeCharacterSections(sections).sections;
  const sectionIds = new Set(sectionList.map((s) => s.id));
  const charactersBySection = new Map<string, string[]>();
  for (const appearance of sanitizeCharacterAppearances(appearances)) {
    if (!profileIds.has(appearance.characterId)) continue;
    if (!sectionIds.has(appearance.sectionId)) continue;
    const list = charactersBySection.get(appearance.sectionId) ?? [];
    list.push(appearance.characterId);
    charactersBySection.set(appearance.sectionId, list);
  }
  const groups = new Map<string, CharacterGroupProfile>();
  for (const section of sectionList) {
    const groupId = groupBy === "chapter" ? section.chapterId : section.kind;
    let group = groups.get(groupId);
    if (!group) {
      group = {
        groupId,
        sectionCount: 0,
        taggedSectionCount: 0,
        characterCounts: {},
        dominantCharacterIds: [],
      };
      groups.set(groupId, group);
    }
    group.sectionCount++;
    const here = charactersBySection.get(section.id);
    if (here && here.length > 0) {
      group.taggedSectionCount++;
      for (const characterId of here) {
        group.characterCounts[characterId] =
          (group.characterCounts[characterId] ?? 0) + 1;
      }
    }
  }
  for (const group of groups.values()) {
    const counts = Object.values(group.characterCounts);
    if (counts.length) {
      const max = Math.max(...counts);
      group.dominantCharacterIds = cleanProfiles
        .map((p) => p.id)
        .filter((id) => group.characterCounts[id] === max);
    }
  }
  return [...groups.values()];
}

export interface CharacterDepthInput {
  profiles: readonly CharacterProfile[];
  traits: readonly CharacterTrait[];
  bonds: readonly CharacterBond[];
  appearances: readonly CharacterAppearance[];
  sections: readonly CharacterSectionRef[];
  options?: AnalyzeCharacterDepthOptions;
}

export interface CharacterDepthReport {
  headline: {
    characterCount: number;
    activeCharacterCount: number;
    appearingCharacterCount: number;
    traitCount: number;
    bondCount: number;
    mutualBondPairCount: number;
    appearanceCount: number;
    sectionCount: number;
    taggedSectionCount: number;
    sectionCoverageShare: number;
    topCharacterId: string | null;
    topShare: number;
    effectiveCharacterCount: number;
    isolatedCount: number;
    neverAppearingCount: number;
  };
  analysis: CharacterDepthAnalysis;
  byChapter: CharacterGroupProfile[];
  byKind: CharacterGroupProfile[];
  notes: CharacterDepthNote[];
}

export function buildCharacterDepthReport(
  input: CharacterDepthInput,
): CharacterDepthReport {
  const analysis = analyzeCharacterDepth(
    input.profiles, input.traits, input.bonds, input.appearances,
    input.sections, input.options ?? {});
  return {
    headline: {
      characterCount: analysis.characterCount,
      activeCharacterCount: analysis.activeCharacterCount,
      appearingCharacterCount:
        analysis.concentration.appearingCharacterCount,
      traitCount: analysis.traitCount,
      bondCount: analysis.bondCount,
      mutualBondPairCount: analysis.mutualBondPairCount,
      appearanceCount: analysis.appearanceCount,
      sectionCount: analysis.sectionCount,
      taggedSectionCount: analysis.taggedSectionCount,
      sectionCoverageShare: analysis.sectionCoverageShare,
      topCharacterId: analysis.concentration.topCharacterId,
      topShare: analysis.concentration.topShare,
      effectiveCharacterCount:
        analysis.concentration.effectiveCharacterCount,
      isolatedCount: analysis.isolatedCharacterIds.length,
      neverAppearingCount: analysis.neverAppearingIds.length,
    },
    analysis,
    byChapter: characterGroupProfiles(
      input.profiles, input.appearances, input.sections, "chapter"),
    byKind: characterGroupProfiles(
      input.profiles, input.appearances, input.sections, "kind"),
    notes: analysis.notes,
  };
}

export interface CharacterTrackDelta {
  characterId: string;
  name: string;
  appearanceCountBefore: number;
  appearanceCountAfter: number;
  appearanceCountDelta: number;
  facetCompletenessBefore: number;
  facetCompletenessAfter: number;
  traitCountBefore: number;
  traitCountAfter: number;
  bondOutCountBefore: number;
  bondOutCountAfter: number;
  directShareBefore: number;
  directShareAfter: number;
  roleBefore: CharacterRole;
  roleAfter: CharacterRole;
  roleChanged: boolean;
}

export interface CharacterAnalysisComparison {
  /** Characters present in both snapshots, largest absolute
   *  appearance change first. */
  deltas: CharacterTrackDelta[];
  addedCharacterIds: string[];
  removedCharacterIds: string[];
  sectionCountBefore: number;
  sectionCountAfter: number;
  sectionCoverageBefore: number;
  sectionCoverageAfter: number;
  appearanceCountBefore: number;
  appearanceCountAfter: number;
  bondCountBefore: number;
  bondCountAfter: number;
}

/** Compare two analyses (e.g. before/after a revision pass). Pure
 *  arithmetic on the derivations; neither snapshot is the standard. */
export function compareCharacterAnalyses(
  before: CharacterDepthAnalysis,
  after: CharacterDepthAnalysis,
): CharacterAnalysisComparison {
  const beforeById = new Map(
    before.tracks.map((t) => [t.characterId, t]));
  const afterById = new Map(after.tracks.map((t) => [t.characterId, t]));
  const deltas: CharacterTrackDelta[] = [];
  for (const [characterId, afterTrack] of afterById) {
    const beforeTrack = beforeById.get(characterId);
    if (!beforeTrack) continue;
    deltas.push({
      characterId,
      name: afterTrack.name,
      appearanceCountBefore: beforeTrack.appearanceCount,
      appearanceCountAfter: afterTrack.appearanceCount,
      appearanceCountDelta:
        afterTrack.appearanceCount - beforeTrack.appearanceCount,
      facetCompletenessBefore: beforeTrack.facetCompleteness,
      facetCompletenessAfter: afterTrack.facetCompleteness,
      traitCountBefore: beforeTrack.traitCount,
      traitCountAfter: afterTrack.traitCount,
      bondOutCountBefore: beforeTrack.bondOutCount,
      bondOutCountAfter: afterTrack.bondOutCount,
      directShareBefore: beforeTrack.directShare,
      directShareAfter: afterTrack.directShare,
      roleBefore: beforeTrack.role,
      roleAfter: afterTrack.role,
      roleChanged: beforeTrack.role !== afterTrack.role,
    });
  }
  deltas.sort((a, b) =>
    Math.abs(b.appearanceCountDelta) - Math.abs(a.appearanceCountDelta) ||
    a.characterId.localeCompare(b.characterId));
  return {
    deltas,
    addedCharacterIds: [...afterById.keys()]
      .filter((id) => !beforeById.has(id)).sort(),
    removedCharacterIds: [...beforeById.keys()]
      .filter((id) => !afterById.has(id)).sort(),
    sectionCountBefore: before.sectionCount,
    sectionCountAfter: after.sectionCount,
    sectionCoverageBefore: before.sectionCoverageShare,
    sectionCoverageAfter: after.sectionCoverageShare,
    appearanceCountBefore: before.appearanceCount,
    appearanceCountAfter: after.appearanceCount,
    bondCountBefore: before.bondCount,
    bondCountAfter: after.bondCount,
  };
}
