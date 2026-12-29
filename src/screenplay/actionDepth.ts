// VersoPad screenplay action depth (wave 21 / lane 5) — a descriptive
// map of the action lines themselves: the non-dialogue prose that
// stages the script. It reads each action element's shape (length
// band, sentences, opening word, terminal punctuation), its surface
// grammar (present/past/continuous/passive markers, -ly adverbs,
// quoted spans, numbers), and what kind of staging its words carry
// (entrances, movement, gesture, gaze, object handling, sound,
// environment, impact, camera direction, internal state, time
// passage, speech written into action). Around the blocks it reads
// the distribution: action runs, the longest dialogue-free stretch,
// action-versus-dialogue balance per scene, where action opens or
// closes a scene, which speakers action names (and whether action
// names them before they first speak), ALL-CAPS tokens and the
// "(30s)" introduction form, repeated phrases and sentences, and
// how action words spread across thirds of the script.
//
// This is the action-line companion to the neighbouring lenses:
// subtextDepth reads nonverbal signals as one channel among several,
// beatDepth reads plot-event markers wherever they fall, formatDepth
// reads the page geometry, and ensembleDepth reads presence. This
// module reads only the action elements, in full, as prose.
//
// Descriptive only, throughout: a category is a surface shape (the
// word "remembering" on the page, a "CLOSE ON" in action), never a
// claim about what can be filmed or what a line accomplishes.
// Camera-direction and internal-state markers are counted beside
// movement and sound so the writer can see the mix; a script dense
// with them and a script with none are reported in the same neutral
// terms. Nothing here scores, grades, ranks, or advises.
//
// Pure functions, no deps beyond the Fountain element model and its
// formatted-line estimate, no mutation of the input script. Word
// counts strip inline [[notes]] and Fountain emphasis markers (they
// do not print); masking replaces them with spaces so evidence spans
// still index into the original text. Speaker identity groups
// case-insensitively ("MARA" / "@Mara" are one speaker); the display
// name is the first form seen. Lyrics count as spoken words unless
// includeLyrics is false.

import { formattedLineCount } from "./fountain";
import type {
  ScreenplayElement,
  ScreenplayScript,
} from "./fountain";

// ---------------------------------------------------------------------------
// Options
// ---------------------------------------------------------------------------

export interface ScreenplayActionDepthOptions {
  /** Action block of at most this many words is a "micro" block
   *  (default 4, clamped 1..10). Descriptive band only. */
  microMaxWords?: number;
  /** Action block of at least this many words is a "long" block
   *  (default 35, clamped 10..200). */
  longMinWords?: number;
  /** Action block of at least this many words is a "wall" block
   *  (default 75, clamped 20..500). Bands are read in order, so a
   *  wall threshold at or below the long threshold leaves the long
   *  band empty rather than reordering the bands. */
  wallMinWords?: number;
  /** Occurrences at/above which a repeated three-word phrase in
   *  action is listed (default 3, clamped 2..20). */
  repeatedPhraseMinCount?: number;
  /** Minimum letters for an ALL-CAPS token to be counted
   *  (default 2, clamped 2..6). */
  capsMinLetters?: number;
  /** Count lyrics elements as spoken words for the action/dialogue
   *  balance (default true). */
  includeLyrics?: boolean;
}

interface ResolvedOptions {
  microMaxWords: number;
  longMinWords: number;
  wallMinWords: number;
  repeatedPhraseMinCount: number;
  capsMinLetters: number;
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
  options: ScreenplayActionDepthOptions,
): ResolvedOptions {
  return {
    microMaxWords: clampInt(options.microMaxWords, 4, 1, 10),
    longMinWords: clampInt(options.longMinWords, 35, 10, 200),
    wallMinWords: clampInt(options.wallMinWords, 75, 20, 500),
    repeatedPhraseMinCount: clampInt(
      options.repeatedPhraseMinCount, 3, 2, 20),
    capsMinLetters: clampInt(options.capsMinLetters, 2, 2, 6),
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

export interface ScreenplayActionMatch {
  /** The matched surface text, as written. */
  evidence: string;
  /** Span in the text the match was found in (start inclusive). */
  start: number;
  end: number;
}

/** Every occurrence of each phrase, word-boundaried, in text order.
 *  A longer phrase containing a shorter one ("bell rings" over
 *  "rings") is one match, not two. */
function phraseMatches(
  text: string,
  phrases: readonly string[],
): ScreenplayActionMatch[] {
  const masked = maskText(text);
  const lower = masked.toLowerCase();
  const matches: ScreenplayActionMatch[] = [];
  for (const phrase of phrases) {
    const pattern = new RegExp(
      `(?<![a-z0-9'])${escapeRegExp(phrase).replace(/ /g, "\\s+")}(?![a-z0-9'])`,
      "g",
    );
    let found: RegExpExecArray | null;
    while ((found = pattern.exec(lower)) !== null) {
      matches.push({
        evidence: text.slice(found.index, found.index + found[0].length),
        start: found.index,
        end: found.index + found[0].length,
      });
      if (pattern.lastIndex === found.index) pattern.lastIndex += 1;
    }
  }
  const kept = matches.filter(
    (match, index) =>
      !matches.some(
        (other, otherIndex) =>
          otherIndex !== index &&
          other.start <= match.start &&
          other.end >= match.end &&
          other.end - other.start > match.end - match.start,
      ),
  );
  return kept.sort((a, b) => a.start - b.start || b.end - a.end);
}

// ---------------------------------------------------------------------------
// Category taxonomy
// ---------------------------------------------------------------------------

/** What kind of staging an action line's words carry. Multi-label:
 *  one block can hold several categories. When a longer phrase
 *  contains a shorter match from another category ("walks in" over
 *  "walks", "wide shot" over "shot"), the longer phrase wins and
 *  the contained match is not counted again. */
export const SCREENPLAY_ACTION_DEPTH_CATEGORIES = [
  "entrance-exit",
  "movement",
  "gesture-body",
  "gaze",
  "object-handling",
  "sound",
  "environment",
  "impact-violence",
  "camera-direction",
  "internal-state",
  "time-passage",
  "speech-in-action",
] as const;
export type ScreenplayActionDepthCategory =
  (typeof SCREENPLAY_ACTION_DEPTH_CATEGORIES)[number];

export interface ScreenplayActionDepthCategoryDef {
  category: ScreenplayActionDepthCategory;
  label: string;
  description: string;
  /** Lexicon phrases, exported so the classification reproduces. */
  phrases: readonly string[];
}

const CATEGORY_LEXICON: Record<
  ScreenplayActionDepthCategory,
  readonly string[]
> = {
  "entrance-exit": [
    "enters", "entered", "entering", "exits", "exited", "exiting",
    "arrives", "arrived", "arriving", "leaves", "left the room",
    "walks in", "walked in", "walks out", "walked out", "comes in",
    "came in", "goes out", "went out", "steps in", "stepped in",
    "steps out", "stepped out", "bursts in", "burst in", "slips in",
    "slipped in", "slips out", "appears", "appeared", "disappears",
    "disappeared", "returns", "returned", "returning", "departs",
    "departed", "shows up", "showed up", "storms in", "storms out",
    "backs out", "backed out", "ducks in", "heads out", "headed out",
    "makes an entrance", "takes his leave", "takes her leave",
  ],
  movement: [
    "walks", "walked", "walking", "runs", "ran", "running", "crosses",
    "crossed", "crossing", "climbs", "climbed", "climbing", "descends",
    "descended", "jumps", "jumped", "jumping", "leaps", "leapt",
    "falls", "fell", "falling", "rises", "rose", "rising", "moves",
    "moved", "moving", "paces", "paced", "pacing", "circles",
    "circled", "approaches", "approached", "retreats", "retreated",
    "backs away", "backed away", "steps back", "stepped back",
    "steps forward", "stepped forward", "steps closer", "drives",
    "drove", "driving", "rides", "rode", "riding", "swims", "swam",
    "crawls", "crawled", "sneaks", "sneaked", "chases", "chased",
    "follows", "followed", "following", "hurries", "hurried",
    "rushes", "rushed", "wanders", "wandered", "limps", "limped",
    "stumbles", "stumbled", "slides", "slid", "rolls", "rolled",
    "spins", "spun", "turns", "turned", "turning", "steers",
    "steered", "rocks", "rocked", "rocking", "sways", "swayed",
    "dances", "danced", "marches", "marched", "tiptoes", "tiptoed",
    "strides", "strode", "bolts", "bolted", "flees", "fled",
    "escapes", "escaped", "dives", "dived", "sinks", "sank",
    "floats", "floated", "drifts", "drifted", "drifting",
  ],
  "gesture-body": [
    "nods", "nodded", "nodding", "shrugs", "shrugged", "smiles",
    "smiled", "smiling", "frowns", "frowned", "grins", "grinned",
    "laughs", "laughed", "laughing", "cries", "cried", "crying",
    "sobs", "sobbed", "trembles", "trembled", "trembling", "shakes",
    "shook", "shaking", "flinches", "flinched", "sighs", "sighed",
    "breathes", "breathed", "breathing", "swallows", "swallowed",
    "blinks", "blinked", "yawns", "yawned", "stretches", "stretched",
    "sits", "sat", "sitting", "stands", "stood", "standing", "lies",
    "lay", "lying", "kneels", "knelt", "leans", "leaned", "leaning",
    "waits", "waited", "waiting", "sleeps", "slept", "sleeping",
    "wakes", "woke", "waking", "waves", "waved", "waving", "points",
    "pointed", "pointing", "beckons", "beckoned", "bows", "bowed",
    "salutes", "saluted", "claps", "clapped", "hands shake",
    "hands shaking", "jaw tightens", "shoulders drop", "head drops",
    "arms crossed", "fists clench", "wipes her eyes",
    "wipes his eyes", "wipes their eyes", "rubs his face",
    "rubs her face", "covers her mouth", "covers his mouth",
    "bites her lip", "bites his lip", "holds her breath",
    "holds his breath", "holds their breath",
  ],
  gaze: [
    "looks", "looked", "looking", "watches", "watched", "watching",
    "stares", "stared", "staring", "glances", "glanced", "glancing",
    "gazes", "gazed", "gazing", "peers", "peered", "peering",
    "squints", "squinted", "scans", "scanned", "sees", "saw",
    "seeing", "spots", "spotted", "notices", "noticed", "eyes on",
    "eyes meet", "meets his eyes", "meets her eyes",
    "meets their eyes", "looks away", "looked away", "looks down",
    "looked down", "looks up", "looked up", "looks back",
    "looked back", "looks over", "looked over", "won't look",
    "avoids his eyes", "avoids her eyes", "avoids their eyes",
    "holds his gaze", "holds her gaze", "holds their gaze",
    "faces", "faced", "facing", "turns to face", "eye contact",
    "locks eyes", "reads the", "studies", "studied", "examines",
    "examined", "inspects", "inspected",
  ],
  "object-handling": [
    "picks up", "picked up", "puts down", "put down", "sets down",
    "set down", "opens", "opened", "opening", "closes", "closed",
    "closing", "shuts", "holds", "held", "holding", "grabs",
    "grabbed", "takes", "took", "taking", "hands over", "handed over",
    "passes", "passed", "drops", "dropped", "dropping", "throws",
    "threw", "throwing", "catches", "caught", "pushes", "pushed",
    "pulls", "pulled", "lifts", "lifted", "carries", "carried",
    "carrying", "hauls", "hauled", "drags", "dragged", "pours",
    "poured", "folds", "folded", "unfolds", "unfolded", "wipes",
    "wiped", "stacks", "stacked", "shuffles", "shuffled", "taps",
    "tapped", "clutches", "clutched", "grips", "gripped", "unlocks",
    "unlocked", "locks", "locked", "lights", "lit",
    "strikes a match", "pockets", "pocketed", "slides the",
    "slides a", "turns the key", "turns the page", "flips through",
    "tears up", "tore up", "crumples", "crumpled", "sweeps",
    "swept", "scrubs", "scrubbed", "washes", "washed", "cooks",
    "cooked", "eats", "ate", "eating", "drinks", "drank",
    "drinking", "smokes", "smoked", "types", "typed", "writes",
    "wrote", "writing", "dials", "dialed", "hangs up", "hung up",
    "answers the phone", "checks his phone", "checks her phone",
    "checks their phone", "checks the time", "counts", "counted",
    "packs", "packed", "unpacks", "unpacked", "loads", "loaded",
    "unloads", "unloaded", "ties", "tied", "unties", "untied",
    "buttons", "buttoned", "zips", "zipped", "dresses", "dressed",
  ],
  sound: [
    "silence", "silent", "quiet", "stillness", "rings", "rang",
    "ringing", "bell rings", "phone rings", "alarm sounds", "slams",
    "slammed", "creaks", "creaked", "groans", "groaned", "hums",
    "hummed", "humming", "buzzes", "buzzed", "beeps", "beeped",
    "clicks", "clicked", "clatters", "clattered", "rattles",
    "rattled", "thuds", "thudded", "bangs", "banged", "knocks",
    "knocked", "knocking", "taps on the door", "sirens", "siren",
    "thunder", "gunshot", "gunshots", "explosion", "screech",
    "screeches", "screeched", "whistle", "whistles", "whistled",
    "horn blares", "engine coughs", "coughs", "coughed", "sneezes",
    "sneezed", "snores", "snored", "cry", "cries out", "gulls cry",
    "birds sing", "music plays", "radio plays", "static crackles",
    "floorboards creak", "door creaks", "wind howls", "rain drums",
    "waves crash", "glass shatters", "shatters", "shattered",
    "echoes", "echoed", "drips", "dripped", "dripping", "ticks",
    "ticked", "ticking", "chimes", "chimed", "murmur of",
    "sound of", "sounds of", "noise", "roar", "roars", "roared",
  ],
  environment: [
    "rain", "rains", "raining", "snow", "snows", "snowing", "wind",
    "fog", "mist", "smoke", "smells of", "smell of", "sunlight",
    "moonlight", "darkness", "shadows", "shadow", "dawn breaks",
    "sun rises", "sun sets", "dusk settles", "night falls",
    "lightning", "storm", "clouds", "overcast", "frost", "ice",
    "mud", "dust motes", "heat shimmers", "cold bites", "steam",
    "flames", "firelight", "candlelight", "neon", "fluorescent",
    "lamplight", "glow", "glows", "glowed", "flickers", "flickered",
    "flickering", "lights flicker", "power cuts", "blackout",
    "tide", "waves lap", "surf", "river rushes",
    "leaves rustle", "trees sway", "branches", "puddles", "wet pavement",
    "gravel crunches", "sand", "salt air", "smells like",
    "stinks of", "reek of", "aroma of",
  ],
  "impact-violence": [
    "hits", "hit", "hitting", "strikes", "struck", "punches",
    "punched", "kicks", "kicked", "slaps", "slapped", "shoves",
    "shoved", "tackles", "tackled", "crashes", "crashed", "crashing",
    "collides", "collided", "smashes", "smashed", "breaks", "broke",
    "breaking", "explodes", "exploded", "exploding", "shoots",
    "shot", "shooting", "fires", "fired", "firing", "stabs",
    "stabbed", "slashes", "slashed", "strangles", "strangled",
    "chokes", "choked", "drowns", "drowned", "burns", "burned",
    "burning", "bleeds", "bled", "bleeding", "wounded", "kills",
    "killed", "killing", "dies", "died", "dying", "dead body",
    "corpse", "blood", "gun", "knife", "blade", "fist", "fight",
    "fights", "fought", "fighting", "struggle", "struggles",
    "struggled", "wrestles", "wrestled", "throws a punch",
    "swings at", "swung at", "headbutts", "headbutted", "bites",
    "bit", "scratches", "scratched", "tears at", "rips", "ripped",
    "slams into", "slammed into", "plunges", "plunged", "shatters against",
  ],
  "camera-direction": [
    "close on", "close-up", "close up", "extreme close", "angle on",
    "another angle", "new angle", "wide shot", "long shot",
    "establishing shot", "tracking shot", "aerial shot", "insert",
    "pov", "point of view", "montage", "series of shots", "we see",
    "we hear", "we follow", "we push in", "we pull back",
    "camera", "pan to", "pans to", "pan across", "tilt up",
    "tilt down", "zoom in", "zoom out", "push in on", "pull back to",
    "reveal", "reveals", "revealed", "cut to", "smash cut",
    "match cut", "dissolve to", "fade in", "fade out", "fade to",
    "freeze frame", "slow motion", "slo-mo", "split screen",
    "superimpose", "title card", "chiron", "lower third",
    "off-screen", "off screen", "o.s.", "v.o.", "voice over",
    "voice-over", "pre-lap", "prelap", "intercut", "cross-cut",
    "flashback", "flash-forward", "flash forward", "dream sequence",
    "back to scene", "back to present", "end of montage",
    "begin montage", "on screen", "onscreen", "in frame",
    "out of frame", "foreground", "background", "rack focus",
    "focus pulls", "handheld", "steadicam", "dolly", "crane shot",
  ],
  "internal-state": [
    "thinks", "thought", "thinking", "remembers", "remembered",
    "remembering", "forgets", "forgot", "knows", "knew", "knowing",
    "realizes", "realized", "realizing", "understands", "understood",
    "feels", "felt", "feeling", "wants", "wanted", "wanting",
    "needs", "needed", "hopes", "hoped", "hoping", "fears",
    "feared", "fearing", "loves", "loved", "loving", "hates",
    "hated", "hating", "decides", "decided", "deciding", "wishes",
    "wished", "dreams of", "dreamed of", "imagines", "imagined",
    "believes", "believed", "wonders", "wondered", "wondering",
    "suspects", "suspected", "regrets", "regretted", "misses",
    "missed", "longs for", "longed for", "craves", "craved",
    "dreads", "dreaded", "expects", "expected", "assumes",
    "assumed", "recognizes", "recognized", "in his mind",
    "in her mind", "in their mind", "to himself", "to herself",
    "to themselves", "silently vows", "makes a decision",
    "changes his mind", "changes her mind", "changes their mind",
    "has an idea", "gets an idea", "it dawns on", "heart sinks",
    "stomach drops", "knows better", "can't help but",
    "cannot help but", "finds himself", "finds herself",
    "finds themselves",
  ],
  "time-passage": [
    "suddenly", "later", "moments later", "a moment later",
    "minutes later", "hours later", "days later", "weeks later",
    "months later", "years later", "the next day", "next morning",
    "that night", "that evening", "meanwhile", "at the same time",
    "simultaneously", "finally", "at last", "eventually",
    "after a beat", "a beat", "pause", "long pause",
    "after a moment", "after a long moment", "in time", "over time",
    "as time passes", "time passes", "seasons pass", "winter comes",
    "spring comes", "summer fades", "by morning", "by nightfall",
    "by dawn", "by dusk", "all night", "all day", "for hours",
    "for days", "for years", "briefly", "instantly", "immediately",
    "without warning", "out of nowhere", "just then", "right then",
  ],
  "speech-in-action": [
    "says", "said", "saying", "whispers", "whispered", "whispering",
    "shouts", "shouted", "shouting", "yells", "yelled", "yelling",
    "screams", "screamed", "screaming", "mutters", "muttered",
    "murmurs", "murmured", "calls out", "called out", "calls",
    "called", "answers", "answered", "replies", "replied", "asks",
    "asked", "tells", "told", "speaks", "spoke", "speaking",
    "talks", "talked", "talking", "argues", "argued", "arguing",
    "pleads", "pleaded", "begs", "begged", "orders", "ordered",
    "commands", "commanded", "warns", "warned", "promises",
    "promised", "lied", "admits", "admitted", "confesses",
    "confessed", "announces", "announced", "declares", "declared",
    "explains", "explained", "sings", "sang", "singing", "hums a tune",
    "chants", "chanted", "prays", "prayed", "curses", "cursed",
    "swears", "swore", "laughs and says", "voice breaks",
    "under his breath", "under her breath", "under their breath",
    "barely audible", "mouths the words", "mouths", "mouthed",
  ],
};

const CATEGORY_DEFS: Record<
  ScreenplayActionDepthCategory,
  { label: string; description: string }
> = {
  "entrance-exit": { label: "Entrance / exit",
    description: "Arriving, leaving, appearing, returning: \"enters\", \"walks out\", \"shows up\"." },
  movement: { label: "Movement",
    description: "Bodies and vehicles in motion: \"crosses\", \"climbs\", \"drifts\"." },
  "gesture-body": { label: "Gesture / body",
    description: "Posture, gesture, and body state: \"nods\", \"sits\", \"hands shake\"." },
  gaze: { label: "Gaze",
    description: "Looking and noticing: \"watches\", \"looks away\", \"eyes meet\"." },
  "object-handling": { label: "Object handling",
    description: "Hands on props and tasks: \"picks up\", \"opens\", \"pours\"." },
  sound: { label: "Sound",
    description: "Non-speech sound and its absence: \"phone rings\", \"creaks\", \"silence\"." },
  environment: { label: "Environment",
    description: "Weather, light, and setting sensation: \"rain\", \"fog\", \"smells of\"." },
  "impact-violence": { label: "Impact / violence",
    description: "Collision, harm, and weapons: \"crashes\", \"slaps\", \"blood\"." },
  "camera-direction": { label: "Camera direction",
    description: "Directing language in action: \"CLOSE ON\", \"we see\", \"montage\", \"POV\"." },
  "internal-state": { label: "Internal state",
    description: "Mind and feeling named in action: \"remembers\", \"knows\", \"decides\"." },
  "time-passage": { label: "Time passage",
    description: "Time markers: \"suddenly\", \"moments later\", \"meanwhile\", \"a beat\"." },
  "speech-in-action": { label: "Speech in action",
    description: "Speaking verbs without a cue: \"whispers\", \"calls out\", \"answers\"." },
};

/** Every category definition, in canonical report order. Exported so
 *  the lexicons are reproducible from the output. */
export const SCREENPLAY_ACTION_DEPTH_CATEGORY_DEFS:
  readonly ScreenplayActionDepthCategoryDef[] =
  SCREENPLAY_ACTION_DEPTH_CATEGORIES.map((category) => ({
    category,
    label: CATEGORY_DEFS[category].label,
    description: CATEGORY_DEFS[category].description,
    phrases: CATEGORY_LEXICON[category],
  }));

const CATEGORY_ORDER = new Map<string, number>(
  SCREENPLAY_ACTION_DEPTH_CATEGORIES.map((category, index) => [category, index]),
);

export type ScreenplayActionDepthCategoryCounts = Record<
  ScreenplayActionDepthCategory,
  number
>;

function zeroCategoryCounts(): ScreenplayActionDepthCategoryCounts {
  return Object.fromEntries(
    SCREENPLAY_ACTION_DEPTH_CATEGORIES.map((category) => [category, 0]),
  ) as ScreenplayActionDepthCategoryCounts;
}

// ---------------------------------------------------------------------------
// Length bands and openings
// ---------------------------------------------------------------------------

export const SCREENPLAY_ACTION_BANDS = [
  "micro",
  "brief",
  "standard",
  "long",
  "wall",
] as const;
export type ScreenplayActionBand = (typeof SCREENPLAY_ACTION_BANDS)[number];

/**
 * Length band of an action block under the resolved thresholds:
 * micro at/below microMaxWords, brief up to 12 words, standard
 * below longMinWords, long below wallMinWords, wall at/above it.
 * Read in that order, so overlapping custom thresholds empty the
 * bands they overtake instead of reordering them.
 */
export function screenplayActionBand(
  words: number,
  options: ScreenplayActionDepthOptions = {},
): ScreenplayActionBand {
  const resolved = resolveOptions(options);
  if (words <= resolved.microMaxWords) return "micro";
  if (words <= 12) return "brief";
  if (words < resolved.longMinWords) return "standard";
  if (words < resolved.wallMinWords) return "long";
  return "wall";
}

export const SCREENPLAY_ACTION_OPENING_KINDS = [
  "caps-name",
  "camera",
  "pronoun",
  "article",
  "time-adverbial",
  "capitalized",
  "lowercase",
  "number",
  "none",
] as const;
export type ScreenplayActionOpeningKind =
  (typeof SCREENPLAY_ACTION_OPENING_KINDS)[number];

const OPENING_PRONOUNS = new Set([
  "he", "she", "they", "it", "we", "i", "you", "his", "her",
  "their", "its", "this", "that",
]);
const OPENING_ARTICLES = new Set(["the", "a", "an"]);
const OPENING_TIME_ADVERBIALS = new Set([
  "suddenly", "then", "now", "later", "meanwhile", "finally",
  "outside", "inside", "above", "below", "nearby", "elsewhere",
  "afterwards", "afterward", "soon", "slowly", "quietly",
]);
const OPENING_CAMERA_WORDS = new Set([
  "close", "angle", "insert", "pov", "montage", "wide", "aerial",
  "tracking", "establishing", "flashback", "intercut", "superimpose",
]);

/** First word token of a text, as written, or null when wordless. */
export function screenplayActionOpeningWord(text: string): string | null {
  const match = /[A-Za-z0-9]+(?:'[A-Za-z]+)?/.exec(maskText(text));
  return match ? text.slice(match.index, match.index + match[0].length) : null;
}

/**
 * Surface shape of a block's opening: an ALL-CAPS name, a camera
 * term, a pronoun, an article, a time/place adverbial, another
 * capitalized word, a lowercase word, or a number. Camera phrases
 * ("CLOSE ON", "we see") are read before the caps/pronoun shapes
 * they start with.
 */
export function screenplayActionOpeningKind(
  text: string,
): ScreenplayActionOpeningKind {
  const masked = maskText(text).trimStart();
  const lower = masked.toLowerCase();
  if (/^(close on|close-up|close up|angle on|we see|we hear|we follow|point of view|series of shots)\b/.test(lower)) {
    return "camera";
  }
  const word = screenplayActionOpeningWord(text);
  if (word === null) return "none";
  if (/^\d/.test(word)) return "number";
  const letters = word.replace(/[^A-Za-z]/g, "");
  if (letters.length >= 2 && letters === letters.toUpperCase()) {
    return OPENING_CAMERA_WORDS.has(word.toLowerCase())
      ? "camera"
      : "caps-name";
  }
  const key = word.toLowerCase();
  if (OPENING_CAMERA_WORDS.has(key)) return "camera";
  if (OPENING_PRONOUNS.has(key)) return "pronoun";
  if (OPENING_ARTICLES.has(key)) return "article";
  if (OPENING_TIME_ADVERBIALS.has(key)) return "time-adverbial";
  if (/^[A-Z]/.test(word)) return "capitalized";
  return "lowercase";
}

// ---------------------------------------------------------------------------
// Sentences
// ---------------------------------------------------------------------------

export type ScreenplayActionTerminal =
  | "period"
  | "exclamation"
  | "question"
  | "ellipsis"
  | "none";

export interface ScreenplayActionSentence {
  /** Sentence text, trimmed, as written. */
  text: string;
  /** Span in the source text (start inclusive). */
  start: number;
  end: number;
  words: number;
  terminal: ScreenplayActionTerminal;
  /** True when the sentence carries no terminal punctuation. */
  unterminated: boolean;
}

const SENTENCE_ABBREVIATIONS = new Set([
  "mr", "mrs", "ms", "dr", "st", "vs", "etc", "approx", "dept",
  "fig", "no", "vol", "pp", "jr", "sr", "prof", "sgt", "capt",
  "lt", "gen", "sen", "rep", "gov", "mt", "ft", "ave", "blvd",
  "e.g", "i.e", "a.m", "p.m", "u.s", "u.k",
]);

/**
 * Split action text into sentences. A sentence ends at ., !, ? or
 * an ellipsis (... or …), absorbing closing quotes and brackets.
 * Periods inside abbreviations ("Dr.", "e.g."), initials ("J. R."),
 * decimals ("3.5"), and letter-flanked forms ("U.S.A") do not split. A newline ends an unterminated
 * sentence, so line-broken fragments stay separate; a terminated
 * sentence may span a newline. Inline [[notes]] and emphasis are
 * masked first, so spans index into the original text.
 */
export function splitScreenplayActionSentences(
  text: string,
): ScreenplayActionSentence[] {
  const masked = maskText(text);
  const sentences: ScreenplayActionSentence[] = [];
  let start = 0;

  const push = (end: number, terminal: ScreenplayActionTerminal): void => {
    const raw = text.slice(start, end);
    const trimmed = raw.trim();
    if (trimmed === "" || countWords(trimmed) === 0) return;
    const lead = raw.length - raw.trimStart().length;
    const trail = raw.length - raw.trimEnd().length;
    sentences.push({
      text: trimmed,
      start: start + lead,
      end: end - trail,
      words: countWords(trimmed),
      terminal,
      unterminated: terminal === "none",
    });
  };

  let i = 0;
  while (i < masked.length) {
    const char = masked[i];
    if (char === "\n") {
      // A newline only breaks a sentence that has not terminated.
      const pending = masked.slice(start, i).trim();
      if (pending !== "" && !/[.!?…]["'”’)\]]*$/.test(pending)) {
        push(i, "none");
        start = i + 1;
      }
      i += 1;
      continue;
    }
    const isEllipsis = masked.startsWith("...", i) || char === "…";
    if (char === "." || char === "!" || char === "?" || isEllipsis) {
      if (char === "." && !isEllipsis) {
        const before = masked.slice(start, i);
        const lastWord = /([A-Za-z]+(?:\.[A-Za-z]+)?)$/.exec(before)?.[1]
          ?.toLowerCase();
        const prevChar = masked[i - 1] ?? "";
        const nextChar = masked[i + 1] ?? "";
        const isDecimal = /\d/.test(prevChar) && /\d/.test(nextChar);
        const isLetterFlanked = /[A-Za-z]/.test(prevChar) &&
          /[A-Za-z]/.test(nextChar);
        const isInitial = /(?:^|\s)[A-Z]$/.test(before);
        const isAbbreviation = lastWord !== undefined &&
          SENTENCE_ABBREVIATIONS.has(lastWord);
        // "etc." at a real sentence end still splits when a capital
        // follows after whitespace; mid-sentence it does not.
        const etcEndsSentence = lastWord === "etc" &&
          /^\s+[A-Z]/.test(masked.slice(i + 1));
        if (isDecimal || isLetterFlanked || isInitial ||
            (isAbbreviation && !etcEndsSentence)) {
          i += 1;
          continue;
        }
      }
      let end = i + (isEllipsis && char === "." ? 3 : 1);
      // Absorb repeated terminal marks ("?!", "!!") and closers.
      while (end < masked.length && /[.!?…]/.test(masked[end])) end += 1;
      while (end < masked.length && /["'”’)\]]/.test(masked[end])) end += 1;
      const terminal: ScreenplayActionTerminal = isEllipsis
        ? "ellipsis"
        : char === "!"
          ? "exclamation"
          : char === "?"
            ? "question"
            : "period";
      push(end, terminal);
      start = end;
      i = end;
      continue;
    }
    i += 1;
  }
  push(masked.length, "none");
  return sentences;
}

// ---------------------------------------------------------------------------
// Grammar surface markers
// ---------------------------------------------------------------------------

/** Common third-person present-tense verb forms counted as present
 *  markers. A lexicon, not a parser: base forms after plural
 *  subjects ("they walk") are not counted. Exported to reproduce. */
export const SCREENPLAY_ACTION_PRESENT_MARKERS: readonly string[] = [
  "is", "are", "am", "has", "have", "does", "enters", "exits",
  "arrives", "leaves", "appears", "disappears", "returns", "walks",
  "runs", "crosses", "climbs", "jumps", "falls", "rises", "moves",
  "paces", "approaches", "drives", "rides", "chases", "follows",
  "hurries", "rushes", "wanders", "limps", "stumbles", "turns",
  "steers", "rocks", "sways", "dances", "marches", "bolts",
  "flees", "escapes", "dives", "sinks", "floats", "drifts",
  "nods", "shrugs", "smiles", "frowns", "grins", "laughs", "cries",
  "sobs", "trembles", "shakes", "flinches", "sighs", "breathes",
  "swallows", "blinks", "sits", "stands", "lies", "kneels",
  "leans", "waits", "sleeps", "wakes", "waves", "points", "bows",
  "looks", "watches", "stares", "glances", "gazes", "peers",
  "squints", "scans", "sees", "spots", "notices", "faces",
  "studies", "opens", "closes", "shuts", "holds", "grabs",
  "takes", "passes", "drops", "throws", "catches", "pushes",
  "pulls", "lifts", "carries", "hauls", "drags", "pours", "folds",
  "wipes", "stacks", "taps", "clutches", "grips", "unlocks",
  "locks", "lights", "pockets", "counts", "packs", "loads",
  "rings", "slams", "creaks", "hums", "buzzes", "beeps", "clicks",
  "rattles", "thuds", "bangs", "knocks", "screeches", "whistles",
  "coughs", "sneezes", "snores", "echoes", "drips", "ticks",
  "chimes", "roars", "rains", "snows", "glows", "flickers",
  "smells", "hits", "strikes", "punches", "kicks", "slaps",
  "shoves", "crashes", "smashes", "breaks", "explodes", "shoots",
  "fires", "stabs", "bleeds", "kills", "dies", "fights",
  "struggles", "bites", "reveals", "thinks", "remembers",
  "forgets", "knows", "realizes", "understands", "feels", "wants",
  "needs", "hopes", "fears", "loves", "hates", "decides",
  "wishes", "imagines", "believes", "wonders", "suspects",
  "regrets", "misses", "dreads", "expects", "assumes",
  "recognizes", "says", "whispers", "shouts", "yells", "screams",
  "mutters", "murmurs", "calls", "answers", "replies", "asks",
  "tells", "speaks", "talks", "argues", "pleads", "begs",
  "orders", "commands", "warns", "promises", "admits",
  "announces", "declares", "explains", "sings", "chants", "prays",
  "curses", "swears", "works", "lives", "keeps", "lets", "tries",
  "starts", "begins", "stops", "continues", "seems", "remains",
  "becomes", "grows", "happens", "belongs", "contains", "covers",
  "fills", "hangs", "rests", "spreads", "stretches", "reaches",
];
const PRESENT_MARKER_SET = new Set(SCREENPLAY_ACTION_PRESENT_MARKERS);

/** Irregular past-tense forms counted as past markers, beside the
 *  regular -ed shape. Ambiguous base/past forms (hit, put, read,
 *  set, shut, let, cut) are deliberately absent. */
export const SCREENPLAY_ACTION_PAST_MARKERS: readonly string[] = [
  "was", "were", "had", "did", "went", "came", "saw", "took",
  "ran", "sat", "stood", "spoke", "fell", "left", "kept", "held",
  "brought", "thought", "felt", "knew", "grew", "began", "broke",
  "chose", "drove", "ate", "found", "gave", "heard", "hid",
  "led", "lost", "made", "met", "paid", "rode", "rose", "sang",
  "sank", "sent", "shook", "shot", "slept", "spent", "stole",
  "swore", "tore", "told", "understood", "woke", "wore", "won",
  "wrote", "built", "caught", "taught", "drank", "lay", "knelt",
  "leapt", "lit", "became", "forgot", "forgave", "froze", "hung",
  "meant", "rang", "slid", "spun", "stuck", "swam", "swept",
  "threw", "wept", "withdrew",
];
const PAST_MARKER_SET = new Set(SCREENPLAY_ACTION_PAST_MARKERS);

/** -ed words that are not past-tense markers on their own. */
const ED_EXCLUSIONS = new Set([
  "red", "bed", "tired", "naked", "sacred", "wicked", "beloved",
  "hundred", "kindred", "indeed", "seed", "weed", "speed", "greed",
  "shed", "sled", "fled",
]);

/** Past participles that do not end in -ed/-en, for the passive
 *  shape (be-verb + participle). */
export const SCREENPLAY_ACTION_PASSIVE_PARTICIPLES: readonly string[] = [
  "taken", "seen", "known", "given", "held", "left", "kept",
  "made", "told", "found", "brought", "caught", "taught", "built",
  "sent", "spent", "lost", "paid", "met", "heard", "felt",
  "thought", "understood", "written", "broken", "chosen",
  "driven", "eaten", "forgotten", "hidden", "spoken", "stolen",
  "torn", "woken", "worn", "done", "gone", "shown", "drawn",
  "thrown", "grown", "begun", "sung", "sunk", "drunk", "shaken",
  "frozen", "beaten", "bitten", "blown", "flown", "laid", "lit",
  "shot", "stuck", "hung", "bound", "wound", "sold", "bought",
];
const PARTICIPLE_SET = new Set(SCREENPLAY_ACTION_PASSIVE_PARTICIPLES);

const BE_VERBS = new Set([
  "am", "is", "are", "was", "were", "be", "been", "being",
]);

/** -ly words that are not adverbs, excluded from the -ly count. */
const LY_EXCLUSIONS = new Set([
  "only", "family", "reply", "supply", "apply", "fly", "july",
  "ally", "belly", "holly", "lily", "assembly", "butterfly",
  "dragonfly", "firefly", "silly", "ugly", "lonely", "lovely",
  "lively", "friendly", "deadly", "elderly", "orderly", "cowardly",
]);

export type ScreenplayActionDominantTense =
  | "present"
  | "past"
  | "tied"
  | "none";

export interface ScreenplayActionGrammar {
  presentMarkers: number;
  pastMarkers: number;
  /** be-verb + -ing shapes ("is walking", "was slowly turning"). */
  continuousMarkers: number;
  /** be-verb + past-participle shapes ("is lit", "was taken"). */
  passiveMarkers: number;
  dominantTense: ScreenplayActionDominantTense;
  /** Words ending in -ly, minus a small non-adverb exclusion list. */
  adverbLy: number;
  exclamations: number;
  questions: number;
  ellipses: number;
  dashes: number;
  commas: number;
  semicolons: number;
  colons: number;
  parenthesizedSpans: number;
  quotedSpans: number;
  /** Tokens containing a digit ("30s", "1912", "3.5"). */
  numbers: number;
}

function isPastMarker(word: string): boolean {
  if (PAST_MARKER_SET.has(word)) return true;
  return word.length > 3 && word.endsWith("ed") && !ED_EXCLUSIONS.has(word);
}

function isParticiple(word: string): boolean {
  return PARTICIPLE_SET.has(word) ||
    (word.length > 3 && (word.endsWith("ed") || word.endsWith("en")) &&
      !ED_EXCLUSIONS.has(word));
}

/** Grammar surface of one action text. Heuristic markers, exported
 *  lexicons above; not a parse. */
export function screenplayActionGrammar(
  text: string,
): ScreenplayActionGrammar {
  const masked = maskText(text);
  const words = wordTokens(text);
  let presentMarkers = 0;
  let pastMarkers = 0;
  let adverbLy = 0;
  let numbers = 0;
  for (const word of words) {
    if (PRESENT_MARKER_SET.has(word)) presentMarkers += 1;
    if (isPastMarker(word)) pastMarkers += 1;
    if (word.length > 3 && word.endsWith("ly") && !LY_EXCLUSIONS.has(word)) {
      adverbLy += 1;
    }
    if (/\d/.test(word)) numbers += 1;
  }
  let continuousMarkers = 0;
  let passiveMarkers = 0;
  for (let i = 0; i < words.length; i += 1) {
    if (!BE_VERBS.has(words[i])) continue;
    let next = words[i + 1];
    if (next !== undefined && next.endsWith("ly") &&
        !LY_EXCLUSIONS.has(next)) {
      next = words[i + 2];
    }
    if (next === undefined) continue;
    if (next.length > 4 && next.endsWith("ing")) continuousMarkers += 1;
    else if (isParticiple(next)) passiveMarkers += 1;
  }
  const count = (pattern: RegExp): number =>
    masked.match(pattern)?.length ?? 0;
  return {
    presentMarkers,
    pastMarkers,
    continuousMarkers,
    passiveMarkers,
    dominantTense: presentMarkers === 0 && pastMarkers === 0
      ? "none"
      : presentMarkers > pastMarkers
        ? "present"
        : pastMarkers > presentMarkers
          ? "past"
          : "tied",
    adverbLy,
    exclamations: count(/!/g),
    questions: count(/\?/g),
    ellipses: count(/\.\.\.|…/g),
    dashes: count(/—|–|--/g),
    commas: count(/,/g),
    semicolons: count(/;/g),
    colons: count(/:/g),
    parenthesizedSpans: count(/\([^)]*\)/g),
    quotedSpans: count(/"[^"\n]*"|“[^”\n]*”/g),
    numbers,
  };
}

// ---------------------------------------------------------------------------
// ALL-CAPS tokens
// ---------------------------------------------------------------------------

/** Caps tokens that are format or camera vocabulary, excluded from
 *  the caps-candidate list (they are still counted as caps). */
export const SCREENPLAY_ACTION_CAPS_EXCLUSIONS: readonly string[] = [
  "INT", "EXT", "EST", "DAY", "NIGHT", "DAWN", "DUSK", "MORNING",
  "EVENING", "AFTERNOON", "CONTINUED", "CONT", "CLOSE", "ANGLE",
  "INSERT", "POV", "MONTAGE", "CUT", "FADE", "DISSOLVE", "SMASH",
  "MATCH", "WIDE", "AERIAL", "TRACKING", "ESTABLISHING", "FLASHBACK",
  "INTERCUT", "SUPERIMPOSE", "ON", "TO", "IN", "OF", "THE", "AND",
  "OS", "VO", "OC", "V.O", "O.S", "O.C", "END", "BEGIN", "SERIES",
  "SHOTS", "SHOT", "UP", "OUT", "BACK", "SCREEN", "FRAME",
];
const CAPS_EXCLUSION_SET = new Set(SCREENPLAY_ACTION_CAPS_EXCLUSIONS);

export interface ScreenplayActionCapsToken {
  token: string;
  /** Span in the source text (start inclusive). */
  start: number;
  end: number;
  /** True for the "NAME (30s)" introduction form. */
  introductionForm: boolean;
}

/**
 * ALL-CAPS tokens in one action text: at least capsMinLetters
 * letters, all uppercase (digits, apostrophes, and hyphens may
 * join). The introduction form is a caps token directly followed
 * by a parenthesized age: "MARA (30s)", "WREN (late 20s)".
 */
export function screenplayActionCapsTokens(
  text: string,
  options: ScreenplayActionDepthOptions = {},
): ScreenplayActionCapsToken[] {
  const resolved = resolveOptions(options);
  const masked = maskText(text);
  const tokens: ScreenplayActionCapsToken[] = [];
  const pattern = /[A-Z][A-Z0-9]*(?:['-][A-Z0-9]+)*/g;
  let found: RegExpExecArray | null;
  while ((found = pattern.exec(masked)) !== null) {
    const token = found[0];
    const letters = token.replace(/[^A-Z]/g, "").length;
    if (letters < resolved.capsMinLetters) continue;
    // Not the tail of a longer mixed-case word ("McDONALD" tail).
    const before = masked[found.index - 1] ?? "";
    if (/[A-Za-z]/.test(before)) continue;
    const after = masked.slice(found.index + token.length);
    tokens.push({
      token,
      start: found.index,
      end: found.index + token.length,
      introductionForm:
        /^\s*\((?:early |mid |late )?\d{1,3}(?:s|'s)?\)/i.test(after),
    });
  }
  return tokens;
}

// ---------------------------------------------------------------------------
// Single-text classification
// ---------------------------------------------------------------------------

export interface ScreenplayActionLineMatch extends ScreenplayActionMatch {
  category: ScreenplayActionDepthCategory;
}

/**
 * Category matches in one action text, in canonical category order,
 * then by span. A match fully contained in a longer match (any
 * category) is dropped: the longer phrase is the one counted.
 */
export function classifyScreenplayActionLine(
  text: string,
): ScreenplayActionLineMatch[] {
  const all: ScreenplayActionLineMatch[] = [];
  for (const category of SCREENPLAY_ACTION_DEPTH_CATEGORIES) {
    for (const match of phraseMatches(text, CATEGORY_LEXICON[category])) {
      all.push({ category, ...match });
    }
  }
  const kept = all.filter(
    (match, index) =>
      !all.some(
        (other, otherIndex) =>
          otherIndex !== index &&
          other.start <= match.start &&
          other.end >= match.end &&
          other.end - other.start > match.end - match.start,
      ),
  );
  return kept.sort(
    (a, b) =>
      (CATEGORY_ORDER.get(a.category) ?? 0) -
        (CATEGORY_ORDER.get(b.category) ?? 0) ||
      a.start - b.start ||
      b.end - a.end,
  );
}

export interface ScreenplayActionTextShape {
  words: number;
  chars: number;
  lines: number;
  sentences: ScreenplayActionSentence[];
  sentenceCount: number;
  meanSentenceWords: number | null;
  longestSentenceWords: number;
  unterminatedSentences: number;
  band: ScreenplayActionBand;
  openingWord: string | null;
  openingKind: ScreenplayActionOpeningKind;
  matches: ScreenplayActionLineMatch[];
  categories: ScreenplayActionDepthCategory[];
  categoryCounts: ScreenplayActionDepthCategoryCounts;
  capsTokens: ScreenplayActionCapsToken[];
  grammar: ScreenplayActionGrammar;
}

/** The full shape of one action text, without script context. */
export function analyzeScreenplayActionText(
  text: string,
  options: ScreenplayActionDepthOptions = {},
): ScreenplayActionTextShape {
  const sentences = splitScreenplayActionSentences(text);
  const matches = classifyScreenplayActionLine(text);
  const categoryCounts = zeroCategoryCounts();
  for (const match of matches) categoryCounts[match.category] += 1;
  const words = countWords(text);
  return {
    words,
    chars: maskText(text).trim().length,
    lines: text === "" ? 0 : text.split("\n").length,
    sentences,
    sentenceCount: sentences.length,
    meanSentenceWords: mean(sentences.map((sentence) => sentence.words)),
    longestSentenceWords: sentences.reduce(
      (max, sentence) => Math.max(max, sentence.words), 0),
    unterminatedSentences: sentences.filter(
      (sentence) => sentence.unterminated).length,
    band: screenplayActionBand(words, options),
    openingWord: screenplayActionOpeningWord(text),
    openingKind: screenplayActionOpeningKind(text),
    matches,
    categories: SCREENPLAY_ACTION_DEPTH_CATEGORIES.filter(
      (category) => categoryCounts[category] > 0),
    categoryCounts,
    capsTokens: screenplayActionCapsTokens(text, options),
    grammar: screenplayActionGrammar(text),
  };
}

// ---------------------------------------------------------------------------
// Block extraction
// ---------------------------------------------------------------------------

export type ScreenplayActionBlockPosition =
  | "prelude"
  | "scene-opening"
  | "scene-closing"
  | "between-speeches"
  | "before-first-speech"
  | "after-last-speech"
  | "no-speech-scene";

export interface ScreenplayActionBlock {
  /** 0-based position among action blocks. */
  index: number;
  elementIndex: number;
  /** 1-based scene index, or null in the prelude. */
  sceneIndex: number | null;
  /** Explicit #number# when present, else the scene position. */
  sceneNumber: string | null;
  heading: string | null;
  position: ScreenplayActionBlockPosition;
  isSceneOpening: boolean;
  isSceneClosing: boolean;
  betweenSpeeches: boolean;
  beforeFirstSpeech: boolean;
  afterLastSpeech: boolean;
  text: string;
  words: number;
  chars: number;
  lines: number;
  /** Formatted lines on the page, from the Fountain estimate. */
  formattedLines: number;
  sentences: ScreenplayActionSentence[];
  sentenceCount: number;
  meanSentenceWords: number | null;
  longestSentenceWords: number;
  unterminatedSentences: number;
  band: ScreenplayActionBand;
  openingWord: string | null;
  openingKind: ScreenplayActionOpeningKind;
  matches: ScreenplayActionLineMatch[];
  categories: ScreenplayActionDepthCategory[];
  categoryCounts: ScreenplayActionDepthCategoryCounts;
  capsTokens: ScreenplayActionCapsToken[];
  /** Distinct caps tokens, in first-appearance order. */
  capsTokenNames: string[];
  grammar: ScreenplayActionGrammar;
  /** Speakers named in the block (display names, speaker order). */
  mentionedSpeakers: string[];
}

function speakerKeyOf(name: string): string {
  return name.trim().replace(/^@/, "").replace(/\s+/g, " ").toUpperCase();
}

const PRINTING_TYPES = new Set([
  "scene_heading", "action", "character", "dialogue",
  "parenthetical", "transition", "centered", "lyrics",
]);

interface SpeakerRecord {
  speaker: string;
  speakerKey: string;
  firstCueElement: number;
  cues: number;
  speeches: number;
  spokenWords: number;
}

interface SceneRecord {
  sceneIndex: number | null;
  sceneNumber: string | null;
  heading: string | null;
  elementIndexes: number[];
  printingIndexes: number[];
  speechCueIndexes: number[];
  spokenWords: number;
  speakers: Set<string>;
}

interface ScriptScan {
  speakers: SpeakerRecord[];
  scenes: SceneRecord[];
  /** Scene record per element index. */
  elementScene: SceneRecord[];
  /** Element indexes of counted speeches' cues, in order. */
  speechCueIndexes: number[];
  orphanSpokenBlocks: number;
  cuesWithoutSpeech: number;
  spokenWords: number;
  dialogueWords: number;
  lyricsWords: number;
}

function scanScript(
  script: ScreenplayScript,
  resolved: ResolvedOptions,
): ScriptScan {
  const displayNames = new Map<string, string>();
  const speakerByKey = new Map<string, SpeakerRecord>();
  const speakers: SpeakerRecord[] = [];
  const prelude: SceneRecord = {
    sceneIndex: null, sceneNumber: null, heading: null,
    elementIndexes: [], printingIndexes: [], speechCueIndexes: [],
    spokenWords: 0, speakers: new Set(),
  };
  const scenes: SceneRecord[] = [];
  const elementScene: SceneRecord[] = [];
  let currentScene = prelude;
  let currentSpeaker: SpeakerRecord | null = null;
  let currentCueElement: number | null = null;
  let currentCueCounted = false;
  const speechCueIndexes: number[] = [];
  let orphanSpokenBlocks = 0;
  let cuesWithoutSpeech = 0;
  let dialogueWords = 0;
  let lyricsWords = 0;

  const closeCue = (): void => {
    if (currentCueElement !== null && !currentCueCounted) {
      cuesWithoutSpeech += 1;
    }
    currentSpeaker = null;
    currentCueElement = null;
    currentCueCounted = false;
  };

  script.elements.forEach((element: ScreenplayElement, elementIndex) => {
    if (element.type === "scene_heading") {
      closeCue();
      const sceneIndex = scenes.length + 1;
      currentScene = {
        sceneIndex,
        sceneNumber: element.sceneNumber ?? String(sceneIndex),
        heading: element.text,
        elementIndexes: [],
        printingIndexes: [],
        speechCueIndexes: [],
        spokenWords: 0,
        speakers: new Set(),
      };
      scenes.push(currentScene);
    }
    elementScene.push(currentScene);
    currentScene.elementIndexes.push(elementIndex);
    if (PRINTING_TYPES.has(element.type)) {
      currentScene.printingIndexes.push(elementIndex);
    }

    switch (element.type) {
      case "character": {
        closeCue();
        const key = speakerKeyOf(element.text);
        let record = speakerByKey.get(key);
        if (!record) {
          const display = element.text.trim().replace(/^@/, "")
            .replace(/\s+/g, " ");
          displayNames.set(key, display);
          record = {
            speaker: display, speakerKey: key,
            firstCueElement: elementIndex, cues: 0, speeches: 0,
            spokenWords: 0,
          };
          speakerByKey.set(key, record);
          speakers.push(record);
        }
        record.cues += 1;
        currentSpeaker = record;
        currentCueElement = elementIndex;
        currentCueCounted = false;
        break;
      }
      case "dialogue":
      case "lyrics": {
        const words = countWords(element.text);
        if (element.type === "dialogue") dialogueWords += words;
        else lyricsWords += words;
        const counted = element.type === "dialogue" || resolved.includeLyrics;
        if (counted) currentScene.spokenWords += words;
        if (currentSpeaker && currentCueElement !== null && counted) {
          if (!currentCueCounted) {
            currentCueCounted = true;
            currentSpeaker.speeches += 1;
            speechCueIndexes.push(currentCueElement);
            currentScene.speechCueIndexes.push(currentCueElement);
            currentScene.speakers.add(currentSpeaker.speaker);
          }
          currentSpeaker.spokenWords += words;
        } else if (!currentSpeaker && counted) {
          orphanSpokenBlocks += 1;
        }
        break;
      }
      case "parenthetical":
      case "note":
      case "boneyard": {
        // Does not break a speech.
        break;
      }
      default: {
        closeCue();
      }
    }
  });
  closeCue();

  const allScenes = prelude.printingIndexes.length > 0
    ? [prelude, ...scenes]
    : scenes;
  return {
    speakers,
    scenes: allScenes,
    elementScene,
    speechCueIndexes,
    orphanSpokenBlocks,
    cuesWithoutSpeech,
    spokenWords: dialogueWords + (resolved.includeLyrics ? lyricsWords : 0),
    dialogueWords,
    lyricsWords,
  };
}

/**
 * Mention forms per speaker: the full name, plus the first name
 * token when it is unique among speakers (action commonly names
 * "MARA" for the cue "MARA VANCE"). Longest form first, so a full
 * name is one mention, not two.
 */
function mentionForms(speakers: readonly SpeakerRecord[]): Map<string, string[]> {
  const firstTokenCounts = new Map<string, number>();
  for (const speaker of speakers) {
    const first = speaker.speakerKey.split(" ")[0];
    firstTokenCounts.set(first, (firstTokenCounts.get(first) ?? 0) + 1);
  }
  const forms = new Map<string, string[]>();
  for (const speaker of speakers) {
    const list = [speaker.speakerKey];
    const first = speaker.speakerKey.split(" ")[0];
    if (first !== speaker.speakerKey && first.length >= 2 &&
        firstTokenCounts.get(first) === 1) {
      list.push(first);
    }
    forms.set(speaker.speakerKey, list);
  }
  return forms;
}

function countMentions(
  text: string,
  forms: readonly string[],
): number {
  const upper = maskText(text).toUpperCase();
  const pattern = new RegExp(
    `(?<![A-Z0-9])(${forms.map(escapeRegExp).join("|")})(?![A-Z0-9])`,
    "g",
  );
  return upper.match(pattern)?.length ?? 0;
}

function extractBlocks(
  script: ScreenplayScript,
  resolved: ResolvedOptions,
  scan: ScriptScan,
): ScreenplayActionBlock[] {
  const forms = mentionForms(scan.speakers);
  const blocks: ScreenplayActionBlock[] = [];
  script.elements.forEach((element, elementIndex) => {
    if (element.type !== "action") return;
    const scene = scan.elementScene[elementIndex];
    const shape = analyzeScreenplayActionText(element.text, resolved);
    const printing = scene.printingIndexes;
    const contentPrinting = printing.filter(
      (index) => script.elements[index].type !== "scene_heading");
    const isSceneOpening = scene.sceneIndex !== null &&
      contentPrinting[0] === elementIndex;
    const isSceneClosing = scene.sceneIndex !== null &&
      contentPrinting[contentPrinting.length - 1] === elementIndex;
    const cues = scene.speechCueIndexes;
    const speechBefore = cues.some((cue) => cue < elementIndex);
    const speechAfter = cues.some((cue) => cue > elementIndex);
    const betweenSpeeches = speechBefore && speechAfter;
    const beforeFirstSpeech = !speechBefore && speechAfter;
    const afterLastSpeech = speechBefore && !speechAfter;
    const position: ScreenplayActionBlockPosition =
      scene.sceneIndex === null
        ? "prelude"
        : isSceneOpening
          ? "scene-opening"
          : isSceneClosing
            ? "scene-closing"
            : betweenSpeeches
              ? "between-speeches"
              : beforeFirstSpeech
                ? "before-first-speech"
                : afterLastSpeech
                  ? "after-last-speech"
                  : "no-speech-scene";
    const mentionedSpeakers = scan.speakers
      .filter((speaker) =>
        countMentions(element.text, forms.get(speaker.speakerKey) ?? []) > 0)
      .map((speaker) => speaker.speaker);
    blocks.push({
      index: blocks.length,
      elementIndex,
      sceneIndex: scene.sceneIndex,
      sceneNumber: scene.sceneNumber,
      heading: scene.heading,
      position,
      isSceneOpening,
      isSceneClosing,
      betweenSpeeches,
      beforeFirstSpeech,
      afterLastSpeech,
      text: element.text,
      words: shape.words,
      chars: shape.chars,
      lines: shape.lines,
      formattedLines: formattedLineCount(element),
      sentences: shape.sentences,
      sentenceCount: shape.sentenceCount,
      meanSentenceWords: shape.meanSentenceWords,
      longestSentenceWords: shape.longestSentenceWords,
      unterminatedSentences: shape.unterminatedSentences,
      band: shape.band,
      openingWord: shape.openingWord,
      openingKind: shape.openingKind,
      matches: shape.matches,
      categories: shape.categories,
      categoryCounts: shape.categoryCounts,
      capsTokens: shape.capsTokens,
      capsTokenNames: [...new Set(shape.capsTokens.map((t) => t.token))],
      grammar: shape.grammar,
      mentionedSpeakers,
    });
  });
  return blocks;
}

/**
 * Every action element as a block, with scene, position relative to
 * the scene's speeches, shape, category matches, caps tokens, and
 * speakers named. Prelude action (before the first heading) is
 * included with a null scene index.
 */
export function extractScreenplayActionBlocks(
  script: ScreenplayScript,
  options: ScreenplayActionDepthOptions = {},
): ScreenplayActionBlock[] {
  const resolved = resolveOptions(options);
  return extractBlocks(script, resolved, scanScript(script, resolved));
}

// ---------------------------------------------------------------------------
// Report shapes
// ---------------------------------------------------------------------------

export interface ScreenplayActionCategoryTotal {
  category: ScreenplayActionDepthCategory;
  label: string;
  matches: number;
  blocks: number;
  shareOfMatches: number;
  matchesPer100ActionWords: number;
}

export interface ScreenplayActionBandTotal {
  band: ScreenplayActionBand;
  blocks: number;
  words: number;
  shareOfBlocks: number;
  shareOfActionWords: number;
}

export interface ScreenplayActionOpeningTotal {
  kind: ScreenplayActionOpeningKind;
  blocks: number;
  shareOfBlocks: number;
}

export interface ScreenplayActionRun {
  /** Block indexes in the run. */
  blockIndexes: number[];
  elementIndexes: number[];
  sceneIndex: number | null;
  blocks: number;
  words: number;
  sentences: number;
}

export interface ScreenplayActionSceneRow {
  /** 1-based scene index, or null for the prelude row. */
  sceneIndex: number | null;
  sceneNumber: string | null;
  heading: string | null;
  elements: number;
  actionBlocks: number;
  actionWords: number;
  spokenWords: number;
  /** Action words over action + spoken words in the scene. */
  actionWordShare: number;
  speeches: number;
  speakers: string[];
  meanBlockWords: number | null;
  longestBlockWords: number;
  sentences: number;
  unterminatedSentences: number;
  bandCounts: Record<ScreenplayActionBand, number>;
  categoryCounts: ScreenplayActionDepthCategoryCounts;
  capsOccurrences: number;
  openingElementType: string | null;
  closingElementType: string | null;
  opensWithAction: boolean;
  closesWithAction: boolean;
  actionOnly: boolean;
  noAction: boolean;
}

export type ScreenplayActionIntroductionOrder =
  | "action-first"
  | "speech-first"
  | "never-named-in-action"
  | "named-but-never-speaks";

export interface ScreenplayActionSpeakerProfile {
  speaker: string;
  cues: number;
  speeches: number;
  spokenWords: number;
  /** Occurrences of the name in action text. */
  actionMentions: number;
  /** Action blocks naming the speaker. */
  actionBlocksNaming: number;
  scenesNamedInAction: number[];
  firstActionMentionElement: number | null;
  firstCueElement: number;
  introductionOrder: ScreenplayActionIntroductionOrder;
  /** Blocks where the name appears in ALL-CAPS form. */
  capsNamedBlocks: number;
  /** Elements with the "NAME (30s)" introduction form. */
  introductionElements: number[];
  categoryCounts: ScreenplayActionDepthCategoryCounts;
  coMentionedWith: { speaker: string; blocks: number }[];
}

export interface ScreenplayActionCapsCandidate {
  token: string;
  occurrences: number;
  blocks: number;
  scenes: (number | null)[];
  firstElementIndex: number;
  /** Elements with the "TOKEN (30s)" introduction form. */
  introductionElements: number[];
}

export interface ScreenplayActionRepeatedPhrase {
  phrase: string;
  occurrences: number;
  blockIndexes: number[];
}

export interface ScreenplayActionDuplicateSentence {
  /** Normalized sentence (lowercase words), the grouping key. */
  normalized: string;
  /** First occurrence as written. */
  example: string;
  occurrences: number;
  blockIndexes: number[];
}

export interface ScreenplayActionThird {
  third: 1 | 2 | 3;
  actionBlocks: number;
  actionWords: number;
  shareOfActionWords: number;
}

export type ScreenplayActionObservationCode =
  | "no-action"
  | "action-only-script"
  | "scene-without-action"
  | "scene-action-only"
  | "long-action-block"
  | "camera-direction-present"
  | "internal-state-present"
  | "caps-candidate"
  | "speaker-never-named-in-action"
  | "past-markers-exceed-present";

export interface ScreenplayActionObservation {
  code: ScreenplayActionObservationCode;
  message: string;
  /** Scene indexes, block indexes, or counts the message rests on. */
  refs: number[];
  names: string[];
}

export interface ScreenplayActionDepthSummary {
  elements: number;
  scenes: number;
  speakers: number;
  speeches: number;
  actionBlocks: number;
  actionWords: number;
  spokenWords: number;
  dialogueWords: number;
  lyricsWords: number;
  /** Action words over action + spoken words. */
  actionWordShare: number;
  actionFormattedLines: number;
  meanBlockWords: number | null;
  medianBlockWords: number | null;
  longestBlockWords: number;
  shortestBlockWords: number;
  sentences: number;
  meanSentenceWords: number | null;
  longestSentenceWords: number;
  unterminatedSentences: number;
  blocksWithMatches: number;
  matchesTotal: number;
  matchesPer100ActionWords: number;
  capsOccurrences: number;
  capsDistinctTokens: number;
  capsCandidates: number;
  introductionForms: number;
  presentMarkers: number;
  pastMarkers: number;
  continuousMarkers: number;
  passiveMarkers: number;
  adverbLy: number;
  dominantTense: ScreenplayActionDominantTense;
  blocksByDominantTense: Record<ScreenplayActionDominantTense, number>;
  actionRuns: number;
  longestRunBlocks: number;
  longestRunWords: number;
  /** Most action words between two consecutive speeches, counting
   *  the stretches before the first and after the last speech. */
  longestDialogueFreeActionWords: number;
  scenesOpeningWithAction: number;
  scenesClosingWithAction: number;
  scenesWithoutAction: number;
  actionOnlyScenes: number;
  orphanSpokenBlocks: number;
  cuesWithoutSpeech: number;
}

export interface ScreenplayActionDepthReport {
  descriptiveOnly: true;
  summary: ScreenplayActionDepthSummary;
  categories: ScreenplayActionCategoryTotal[];
  bands: ScreenplayActionBandTotal[];
  openings: ScreenplayActionOpeningTotal[];
  blocks: ScreenplayActionBlock[];
  runs: ScreenplayActionRun[];
  /** Prelude row when prelude material exists, then one row per scene. */
  scenes: ScreenplayActionSceneRow[];
  speakers: ScreenplayActionSpeakerProfile[];
  capsCandidates: ScreenplayActionCapsCandidate[];
  repeatedPhrases: ScreenplayActionRepeatedPhrase[];
  duplicateSentences: ScreenplayActionDuplicateSentence[];
  repeatedOpeningWords: { word: string; blocks: number }[];
  thirds: ScreenplayActionThird[];
  observations: ScreenplayActionObservation[];
  method: string[];
}

// ---------------------------------------------------------------------------
// Report builder
// ---------------------------------------------------------------------------

/**
 * The full descriptive report: category, band, and opening totals,
 * every action block, action runs, scene rows (prelude first when
 * present), speaker mention profiles, caps candidates, repeated
 * phrases and sentences, thirds of the script, and factual
 * observations. No score or advice anywhere.
 */
export function buildScreenplayActionDepthReport(
  script: ScreenplayScript,
  options: ScreenplayActionDepthOptions = {},
): ScreenplayActionDepthReport {
  const resolved = resolveOptions(options);
  const scan = scanScript(script, resolved);
  const blocks = extractBlocks(script, resolved, scan);
  const elements = script.elements;
  const forms = mentionForms(scan.speakers);

  const actionWords = blocks.reduce((sum, block) => sum + block.words, 0);
  const matchesTotal = blocks.reduce(
    (sum, block) => sum + block.matches.length, 0);

  const categories: ScreenplayActionCategoryTotal[] =
    SCREENPLAY_ACTION_DEPTH_CATEGORIES.map((category) => {
      const matches = blocks.reduce(
        (sum, block) => sum + block.categoryCounts[category], 0);
      return {
        category,
        label: CATEGORY_DEFS[category].label,
        matches,
        blocks: blocks.filter(
          (block) => block.categoryCounts[category] > 0).length,
        shareOfMatches: share(matches, matchesTotal),
        matchesPer100ActionWords: actionWords > 0
          ? round((matches / actionWords) * 100, 4)
          : 0,
      };
    });

  const bands: ScreenplayActionBandTotal[] = SCREENPLAY_ACTION_BANDS.map(
    (band) => {
      const inBand = blocks.filter((block) => block.band === band);
      const words = inBand.reduce((sum, block) => sum + block.words, 0);
      return {
        band,
        blocks: inBand.length,
        words,
        shareOfBlocks: share(inBand.length, blocks.length),
        shareOfActionWords: share(words, actionWords),
      };
    });

  const openings: ScreenplayActionOpeningTotal[] =
    SCREENPLAY_ACTION_OPENING_KINDS.map((kind) => {
      const count = blocks.filter(
        (block) => block.openingKind === kind).length;
      return { kind, blocks: count, shareOfBlocks: share(count, blocks.length) };
    });

  // Action runs: consecutive action blocks in one scene, separated
  // only by non-printing elements (note / boneyard / section /
  // synopsis / page break).
  const runs: ScreenplayActionRun[] = [];
  for (const block of blocks) {
    const previous = runs[runs.length - 1];
    const previousBlock = previous
      ? blocks[previous.blockIndexes[previous.blockIndexes.length - 1]]
      : null;
    let joins = false;
    if (previous && previousBlock &&
        previous.sceneIndex === block.sceneIndex) {
      joins = true;
      for (let e = previousBlock.elementIndex + 1;
           e < block.elementIndex; e += 1) {
        if (PRINTING_TYPES.has(elements[e].type)) {
          joins = false;
          break;
        }
      }
    }
    if (previous && joins) {
      previous.blockIndexes.push(block.index);
      previous.elementIndexes.push(block.elementIndex);
      previous.blocks += 1;
      previous.words += block.words;
      previous.sentences += block.sentenceCount;
    } else {
      runs.push({
        blockIndexes: [block.index],
        elementIndexes: [block.elementIndex],
        sceneIndex: block.sceneIndex,
        blocks: 1,
        words: block.words,
        sentences: block.sentenceCount,
      });
    }
  }

  // Longest dialogue-free stretch, in action words, between
  // consecutive speeches (script edges included).
  let longestDialogueFreeActionWords = 0;
  {
    const boundaries = [-1, ...scan.speechCueIndexes, elements.length];
    // A speech ends at its last spoken element; using cue positions
    // as boundaries is exact for action words, since action between
    // a cue and its dialogue would close the cue (the dialogue
    // would be orphaned) and so belongs to the stretch after it.
    for (let i = 0; i + 1 < boundaries.length; i += 1) {
      const words = blocks
        .filter((block) => block.elementIndex > boundaries[i] &&
          block.elementIndex < boundaries[i + 1])
        .reduce((sum, block) => sum + block.words, 0);
      longestDialogueFreeActionWords = Math.max(
        longestDialogueFreeActionWords, words);
    }
  }

  const scenes: ScreenplayActionSceneRow[] = scan.scenes.map((scene) => {
    const sceneBlocks = blocks.filter(
      (block) => block.sceneIndex === scene.sceneIndex);
    const sceneActionWords = sceneBlocks.reduce(
      (sum, block) => sum + block.words, 0);
    const bandCounts = Object.fromEntries(
      SCREENPLAY_ACTION_BANDS.map((band) => [band, 0]),
    ) as Record<ScreenplayActionBand, number>;
    const categoryCounts = zeroCategoryCounts();
    for (const block of sceneBlocks) {
      bandCounts[block.band] += 1;
      for (const category of SCREENPLAY_ACTION_DEPTH_CATEGORIES) {
        categoryCounts[category] += block.categoryCounts[category];
      }
    }
    const contentPrinting = scene.printingIndexes.filter(
      (index) => elements[index].type !== "scene_heading");
    const openingElementType = contentPrinting.length > 0
      ? elements[contentPrinting[0]].type
      : null;
    const closingElementType = contentPrinting.length > 0
      ? elements[contentPrinting[contentPrinting.length - 1]].type
      : null;
    return {
      sceneIndex: scene.sceneIndex,
      sceneNumber: scene.sceneNumber,
      heading: scene.heading,
      elements: scene.elementIndexes.length,
      actionBlocks: sceneBlocks.length,
      actionWords: sceneActionWords,
      spokenWords: scene.spokenWords,
      actionWordShare: share(
        sceneActionWords, sceneActionWords + scene.spokenWords),
      speeches: scene.speechCueIndexes.length,
      speakers: [...scene.speakers],
      meanBlockWords: mean(sceneBlocks.map((block) => block.words)),
      longestBlockWords: sceneBlocks.reduce(
        (max, block) => Math.max(max, block.words), 0),
      sentences: sceneBlocks.reduce(
        (sum, block) => sum + block.sentenceCount, 0),
      unterminatedSentences: sceneBlocks.reduce(
        (sum, block) => sum + block.unterminatedSentences, 0),
      bandCounts,
      categoryCounts,
      capsOccurrences: sceneBlocks.reduce(
        (sum, block) => sum + block.capsTokens.length, 0),
      openingElementType,
      closingElementType,
      opensWithAction: openingElementType === "action",
      closesWithAction: closingElementType === "action",
      actionOnly: sceneBlocks.length > 0 &&
        scene.speechCueIndexes.length === 0,
      noAction: sceneBlocks.length === 0,
    };
  });
  const numberedScenes = scenes.filter((row) => row.sceneIndex !== null);

  // Speaker mention profiles.
  const speakers: ScreenplayActionSpeakerProfile[] = scan.speakers.map(
    (speaker) => {
      const speakerForms = forms.get(speaker.speakerKey) ?? [];
      const namingBlocks = blocks.filter((block) =>
        block.mentionedSpeakers.includes(speaker.speaker));
      const actionMentions = blocks.reduce(
        (sum, block) => sum + countMentions(block.text, speakerForms), 0);
      const categoryCounts = zeroCategoryCounts();
      for (const block of namingBlocks) {
        for (const category of SCREENPLAY_ACTION_DEPTH_CATEGORIES) {
          categoryCounts[category] += block.categoryCounts[category];
        }
      }
      const capsForms = new Set(speakerForms);
      let capsNamedBlocks = 0;
      const introductionElements: number[] = [];
      for (const block of blocks) {
        const named = block.capsTokens.filter(
          (token) => capsForms.has(token.token));
        if (named.length > 0) capsNamedBlocks += 1;
        if (named.some((token) => token.introductionForm)) {
          introductionElements.push(block.elementIndex);
        }
      }
      const firstActionMentionElement = namingBlocks.length > 0
        ? namingBlocks[0].elementIndex
        : null;
      const introductionOrder: ScreenplayActionIntroductionOrder =
        firstActionMentionElement === null
          ? "never-named-in-action"
          : speaker.speeches === 0
            ? "named-but-never-speaks"
            : firstActionMentionElement < speaker.firstCueElement
              ? "action-first"
              : "speech-first";
      const coCounts = new Map<string, number>();
      for (const block of namingBlocks) {
        for (const other of block.mentionedSpeakers) {
          if (other === speaker.speaker) continue;
          coCounts.set(other, (coCounts.get(other) ?? 0) + 1);
        }
      }
      return {
        speaker: speaker.speaker,
        cues: speaker.cues,
        speeches: speaker.speeches,
        spokenWords: speaker.spokenWords,
        actionMentions,
        actionBlocksNaming: namingBlocks.length,
        scenesNamedInAction: [...new Set(
          namingBlocks.map((block) => block.sceneIndex)
            .filter((index): index is number => index !== null),
        )].sort((a, b) => a - b),
        firstActionMentionElement,
        firstCueElement: speaker.firstCueElement,
        introductionOrder,
        capsNamedBlocks,
        introductionElements,
        categoryCounts,
        coMentionedWith: [...coCounts.entries()]
          .map(([name, count]) => ({ speaker: name, blocks: count }))
          .sort((a, b) => b.blocks - a.blocks ||
            a.speaker.localeCompare(b.speaker)),
      };
    });

  // Caps candidates: caps tokens matching no speaker form and no
  // format/camera vocabulary. Listed as tokens, not as people.
  const speakerCapsForms = new Set<string>();
  for (const speakerForms of forms.values()) {
    for (const form of speakerForms) speakerCapsForms.add(form);
  }
  const capsByToken = new Map<string, ScreenplayActionCapsCandidate & {
    blockSet: Set<number>;
    sceneSet: Set<number | null>;
  }>();
  let capsOccurrences = 0;
  let introductionForms = 0;
  const distinctCaps = new Set<string>();
  for (const block of blocks) {
    for (const token of block.capsTokens) {
      capsOccurrences += 1;
      distinctCaps.add(token.token);
      if (token.introductionForm) introductionForms += 1;
      if (speakerCapsForms.has(token.token) ||
          CAPS_EXCLUSION_SET.has(token.token)) {
        continue;
      }
      let entry = capsByToken.get(token.token);
      if (!entry) {
        entry = {
          token: token.token, occurrences: 0, blocks: 0, scenes: [],
          firstElementIndex: block.elementIndex,
          introductionElements: [],
          blockSet: new Set(), sceneSet: new Set(),
        };
        capsByToken.set(token.token, entry);
      }
      entry.occurrences += 1;
      entry.blockSet.add(block.index);
      entry.sceneSet.add(block.sceneIndex);
      if (token.introductionForm &&
          !entry.introductionElements.includes(block.elementIndex)) {
        entry.introductionElements.push(block.elementIndex);
      }
    }
  }
  const capsCandidates: ScreenplayActionCapsCandidate[] =
    [...capsByToken.values()]
      .map((entry) => ({
        token: entry.token,
        occurrences: entry.occurrences,
        blocks: entry.blockSet.size,
        scenes: [...entry.sceneSet].sort(
          (a, b) => (a ?? 0) - (b ?? 0)),
        firstElementIndex: entry.firstElementIndex,
        introductionElements: entry.introductionElements,
      }))
      .sort((a, b) => b.occurrences - a.occurrences ||
        a.token.localeCompare(b.token));

  // Repeated three-word phrases across action blocks.
  const phraseMap = new Map<string, {
    occurrences: number; blockSet: Set<number>;
  }>();
  for (const block of blocks) {
    const words = wordTokens(block.text);
    for (let i = 0; i + 2 < words.length; i += 1) {
      const phrase = words.slice(i, i + 3).join(" ");
      let entry = phraseMap.get(phrase);
      if (!entry) {
        entry = { occurrences: 0, blockSet: new Set() };
        phraseMap.set(phrase, entry);
      }
      entry.occurrences += 1;
      entry.blockSet.add(block.index);
    }
  }
  const repeatedPhrases: ScreenplayActionRepeatedPhrase[] =
    [...phraseMap.entries()]
      .filter(([, entry]) =>
        entry.occurrences >= resolved.repeatedPhraseMinCount)
      .map(([phrase, entry]) => ({
        phrase,
        occurrences: entry.occurrences,
        blockIndexes: [...entry.blockSet].sort((a, b) => a - b),
      }))
      .sort((a, b) => b.occurrences - a.occurrences ||
        a.phrase.localeCompare(b.phrase));

  // Duplicate sentences (normalized, at least three words).
  const sentenceMap = new Map<string, {
    example: string; occurrences: number; blockSet: Set<number>;
  }>();
  for (const block of blocks) {
    for (const sentence of block.sentences) {
      const normalized = wordTokens(sentence.text).join(" ");
      if (normalized.split(" ").length < 3) continue;
      let entry = sentenceMap.get(normalized);
      if (!entry) {
        entry = { example: sentence.text, occurrences: 0, blockSet: new Set() };
        sentenceMap.set(normalized, entry);
      }
      entry.occurrences += 1;
      entry.blockSet.add(block.index);
    }
  }
  const duplicateSentences: ScreenplayActionDuplicateSentence[] =
    [...sentenceMap.entries()]
      .filter(([, entry]) => entry.occurrences >= 2)
      .map(([normalized, entry]) => ({
        normalized,
        example: entry.example,
        occurrences: entry.occurrences,
        blockIndexes: [...entry.blockSet].sort((a, b) => a - b),
      }))
      .sort((a, b) => b.occurrences - a.occurrences ||
        a.normalized.localeCompare(b.normalized));

  const openingWordCounts = new Map<string, number>();
  for (const block of blocks) {
    if (!block.openingWord) continue;
    const key = block.openingWord.toLowerCase();
    openingWordCounts.set(key, (openingWordCounts.get(key) ?? 0) + 1);
  }
  const repeatedOpeningWords = [...openingWordCounts.entries()]
    .filter(([, count]) => count >= 2)
    .map(([word, count]) => ({ word, blocks: count }))
    .sort((a, b) => b.blocks - a.blocks || a.word.localeCompare(b.word));

  // Thirds of the script by element position.
  const thirds: ScreenplayActionThird[] = ([1, 2, 3] as const).map(
    (third) => {
      const inThird = blocks.filter((block) => {
        if (elements.length === 0) return false;
        const position = Math.min(
          2, Math.floor((block.elementIndex / elements.length) * 3));
        return position === third - 1;
      });
      const words = inThird.reduce((sum, block) => sum + block.words, 0);
      return {
        third,
        actionBlocks: inThird.length,
        actionWords: words,
        shareOfActionWords: share(words, actionWords),
      };
    });

  const grammarTotals = blocks.reduce(
    (totals, block) => ({
      presentMarkers: totals.presentMarkers + block.grammar.presentMarkers,
      pastMarkers: totals.pastMarkers + block.grammar.pastMarkers,
      continuousMarkers:
        totals.continuousMarkers + block.grammar.continuousMarkers,
      passiveMarkers: totals.passiveMarkers + block.grammar.passiveMarkers,
      adverbLy: totals.adverbLy + block.grammar.adverbLy,
    }),
    { presentMarkers: 0, pastMarkers: 0, continuousMarkers: 0,
      passiveMarkers: 0, adverbLy: 0 },
  );
  const blocksByDominantTense: Record<
    ScreenplayActionDominantTense, number
  > = { present: 0, past: 0, tied: 0, none: 0 };
  for (const block of blocks) {
    blocksByDominantTense[block.grammar.dominantTense] += 1;
  }
  const sentenceWords = blocks.flatMap(
    (block) => block.sentences.map((sentence) => sentence.words));

  const summary: ScreenplayActionDepthSummary = {
    elements: elements.length,
    scenes: numberedScenes.length,
    speakers: scan.speakers.length,
    speeches: scan.speechCueIndexes.length,
    actionBlocks: blocks.length,
    actionWords,
    spokenWords: scan.spokenWords,
    dialogueWords: scan.dialogueWords,
    lyricsWords: scan.lyricsWords,
    actionWordShare: share(actionWords, actionWords + scan.spokenWords),
    actionFormattedLines: blocks.reduce(
      (sum, block) => sum + block.formattedLines, 0),
    meanBlockWords: mean(blocks.map((block) => block.words)),
    medianBlockWords: median(blocks.map((block) => block.words)),
    longestBlockWords: blocks.reduce(
      (max, block) => Math.max(max, block.words), 0),
    shortestBlockWords: blocks.length > 0
      ? Math.min(...blocks.map((block) => block.words))
      : 0,
    sentences: sentenceWords.length,
    meanSentenceWords: mean(sentenceWords),
    longestSentenceWords: sentenceWords.reduce(
      (max, words) => Math.max(max, words), 0),
    unterminatedSentences: blocks.reduce(
      (sum, block) => sum + block.unterminatedSentences, 0),
    blocksWithMatches: blocks.filter(
      (block) => block.matches.length > 0).length,
    matchesTotal,
    matchesPer100ActionWords: actionWords > 0
      ? round((matchesTotal / actionWords) * 100, 4)
      : 0,
    capsOccurrences,
    capsDistinctTokens: distinctCaps.size,
    capsCandidates: capsCandidates.length,
    introductionForms,
    presentMarkers: grammarTotals.presentMarkers,
    pastMarkers: grammarTotals.pastMarkers,
    continuousMarkers: grammarTotals.continuousMarkers,
    passiveMarkers: grammarTotals.passiveMarkers,
    adverbLy: grammarTotals.adverbLy,
    dominantTense: grammarTotals.presentMarkers === 0 &&
        grammarTotals.pastMarkers === 0
      ? "none"
      : grammarTotals.presentMarkers > grammarTotals.pastMarkers
        ? "present"
        : grammarTotals.pastMarkers > grammarTotals.presentMarkers
          ? "past"
          : "tied",
    blocksByDominantTense,
    actionRuns: runs.length,
    longestRunBlocks: runs.reduce(
      (max, run) => Math.max(max, run.blocks), 0),
    longestRunWords: runs.reduce(
      (max, run) => Math.max(max, run.words), 0),
    longestDialogueFreeActionWords,
    scenesOpeningWithAction: numberedScenes.filter(
      (row) => row.opensWithAction).length,
    scenesClosingWithAction: numberedScenes.filter(
      (row) => row.closesWithAction).length,
    scenesWithoutAction: numberedScenes.filter(
      (row) => row.noAction).length,
    actionOnlyScenes: numberedScenes.filter(
      (row) => row.actionOnly).length,
    orphanSpokenBlocks: scan.orphanSpokenBlocks,
    cuesWithoutSpeech: scan.cuesWithoutSpeech,
  };

  const observations: ScreenplayActionObservation[] = [];
  const observe = (
    code: ScreenplayActionObservationCode,
    message: string,
    refs: number[] = [],
    names: string[] = [],
  ): void => {
    observations.push({ code, message, refs, names });
  };
  if (blocks.length === 0) {
    observe("no-action", "No action elements in the script.");
  } else if (summary.speeches === 0) {
    observe("action-only-script",
      "Action is present and no speech is counted in the script.",
      [blocks.length]);
  }
  const withoutAction = numberedScenes.filter((row) => row.noAction);
  if (withoutAction.length > 0) {
    observe("scene-without-action",
      `${withoutAction.length} scene(s) contain no action element.`,
      withoutAction.map((row) => row.sceneIndex as number));
  }
  const actionOnly = numberedScenes.filter((row) => row.actionOnly);
  if (actionOnly.length > 0) {
    observe("scene-action-only",
      `${actionOnly.length} scene(s) contain action and no speech.`,
      actionOnly.map((row) => row.sceneIndex as number));
  }
  const longBlocks = blocks.filter(
    (block) => block.words >= resolved.longMinWords);
  if (longBlocks.length > 0) {
    observe("long-action-block",
      `${longBlocks.length} action block(s) run to at least ` +
        `${resolved.longMinWords} words.`,
      longBlocks.map((block) => block.index));
  }
  const cameraMatches = categories.find(
    (row) => row.category === "camera-direction")?.matches ?? 0;
  if (cameraMatches > 0) {
    observe("camera-direction-present",
      `Camera-direction language appears ${cameraMatches} time(s) ` +
        "in action.",
      [cameraMatches]);
  }
  const internalMatches = categories.find(
    (row) => row.category === "internal-state")?.matches ?? 0;
  if (internalMatches > 0) {
    observe("internal-state-present",
      `Internal-state language appears ${internalMatches} time(s) ` +
        "in action.",
      [internalMatches]);
  }
  if (capsCandidates.length > 0) {
    observe("caps-candidate",
      `${capsCandidates.length} ALL-CAPS token(s) in action match ` +
        "no cued speaker and no format vocabulary.",
      capsCandidates.map((candidate) => candidate.firstElementIndex),
      capsCandidates.map((candidate) => candidate.token));
  }
  const neverNamed = speakers.filter(
    (speaker) => speaker.introductionOrder === "never-named-in-action");
  if (neverNamed.length > 0 && blocks.length > 0) {
    observe("speaker-never-named-in-action",
      `${neverNamed.length} cued speaker(s) are never named in action.`,
      neverNamed.map((speaker) => speaker.firstCueElement),
      neverNamed.map((speaker) => speaker.speaker));
  }
  if (grammarTotals.pastMarkers > grammarTotals.presentMarkers &&
      grammarTotals.pastMarkers >= 3) {
    observe("past-markers-exceed-present",
      `Past-tense markers (${grammarTotals.pastMarkers}) outnumber ` +
        `present-tense markers (${grammarTotals.presentMarkers}) ` +
        "in action.",
      [grammarTotals.pastMarkers, grammarTotals.presentMarkers]);
  }

  return {
    descriptiveOnly: true,
    summary,
    categories,
    bands,
    openings,
    blocks,
    runs,
    scenes,
    speakers,
    capsCandidates,
    repeatedPhrases,
    duplicateSentences,
    repeatedOpeningWords,
    thirds,
    observations,
    method: [
      "Only action elements are read as blocks; dialogue, lyrics, " +
        "parentheticals, and headings supply scene and speech " +
        "context. Inline [[notes]] and emphasis markers are masked " +
        "before matching, with spans indexing into the original text.",
      "Categories are fixed phrase lexicons, exported in " +
        "SCREENPLAY_ACTION_DEPTH_CATEGORY_DEFS. A match contained " +
        "in a longer match is counted once, under the longer phrase.",
      `Length bands: micro at most ${resolved.microMaxWords} words, ` +
        `brief to 12, standard below ${resolved.longMinWords}, long ` +
        `below ${resolved.wallMinWords}, wall at or above ` +
        `${resolved.wallMinWords}.`,
      "Tense figures are surface markers: a present-tense verb " +
        "lexicon, irregular past forms plus the -ed shape, and " +
        "be-verb shapes for continuous and passive. They are " +
        "counts of forms on the page, not a parse.",
      "A speaker is named in action when the full cue name, or a " +
        "unique first name token, appears in the block. Caps " +
        "candidates are ALL-CAPS tokens matching no speaker and no " +
        "format vocabulary; the list records tokens, not people.",
      resolved.includeLyrics
        ? "Lyrics count as spoken words in the action/dialogue balance."
        : "Lyrics are not counted as spoken words in the " +
          "action/dialogue balance.",
      "Thirds divide the script by element position. Repeated " +
        `phrases are three-word sequences occurring at least ` +
        `${resolved.repeatedPhraseMinCount} time(s) in action.`,
    ],
  };
}

// ---------------------------------------------------------------------------
// Rendering
// ---------------------------------------------------------------------------

export interface RenderScreenplayActionDepthOptions {
  /** Scene rows to print (default all); the remainder is counted. */
  maxScenes?: number;
  /** Speaker rows to print (default all); the remainder is counted. */
  maxSpeakers?: number;
  /** Caps-candidate rows to print (default all). */
  maxCapsCandidates?: number;
  /** Repeated-phrase rows to print (default all). */
  maxRepeatedPhrases?: number;
  includeScenes?: boolean;
  includeSpeakers?: boolean;
  includeObservations?: boolean;
}

function percent(fraction: number): string {
  return `${Math.round(fraction * 100)}%`;
}

function cell(text: string): string {
  return text.replace(/\|/g, "\\|").replace(/\n/g, " ");
}

/** Markdown sheet for the report. Descriptive figures only. */
export function renderScreenplayActionDepthReport(
  report: ScreenplayActionDepthReport,
  options: RenderScreenplayActionDepthOptions = {},
): string {
  const lines: string[] = [];
  const summary = report.summary;
  lines.push("# Action depth — the lines between the dialogue");
  lines.push("");
  lines.push(
    `Action blocks: ${summary.actionBlocks} · Action words: ` +
      `${summary.actionWords} · Spoken words: ${summary.spokenWords} · ` +
      `Scenes: ${summary.scenes} · Speakers: ${summary.speakers}`,
  );
  lines.push(
    `Action share of action + spoken words: ` +
      `${percent(summary.actionWordShare)} · Mean block: ` +
      `${summary.meanBlockWords ?? "—"} words · Longest block: ` +
      `${summary.longestBlockWords} words · Sentences: ` +
      `${summary.sentences}`,
  );
  lines.push(
    `Category matches: ${summary.matchesTotal} ` +
      `(${summary.matchesPer100ActionWords} per 100 action words) · ` +
      `ALL-CAPS occurrences: ${summary.capsOccurrences} · ` +
      `Introduction forms: ${summary.introductionForms}`,
  );
  lines.push(
    `Tense markers: present ${summary.presentMarkers}, past ` +
      `${summary.pastMarkers}, continuous ` +
      `${summary.continuousMarkers}, passive ` +
      `${summary.passiveMarkers} · -ly words: ${summary.adverbLy}`,
  );
  lines.push(
    `Action runs: ${summary.actionRuns} (longest ` +
      `${summary.longestRunWords} words) · Longest dialogue-free ` +
      `stretch: ${summary.longestDialogueFreeActionWords} action words`,
  );
  lines.push("");

  lines.push("## Categories");
  lines.push("");
  lines.push("| Category | Matches | Blocks | Share | Per 100 words |");
  lines.push("| --- | ---: | ---: | ---: | ---: |");
  for (const row of report.categories) {
    lines.push(
      `| ${row.label} | ${row.matches} | ${row.blocks} | ` +
        `${percent(row.shareOfMatches)} | ` +
        `${row.matchesPer100ActionWords} |`,
    );
  }
  lines.push("");

  lines.push("## Length bands and openings");
  lines.push("");
  lines.push("| Band | Blocks | Words | Share of blocks |");
  lines.push("| --- | ---: | ---: | ---: |");
  for (const row of report.bands) {
    lines.push(
      `| ${row.band} | ${row.blocks} | ${row.words} | ` +
        `${percent(row.shareOfBlocks)} |`,
    );
  }
  lines.push("");
  const openingText = report.openings
    .filter((row) => row.blocks > 0)
    .map((row) => `${row.kind} ${row.blocks}`)
    .join(" · ");
  lines.push(`Openings: ${openingText || "none"}`);
  const thirdText = report.thirds
    .map((row) => `third ${row.third}: ${row.actionWords} words ` +
      `(${percent(row.shareOfActionWords)})`)
    .join(" · ");
  lines.push(`Action words by script third: ${thirdText}`);
  lines.push("");

  if (options.includeScenes !== false) {
    lines.push("## Scenes");
    lines.push("");
    if (report.scenes.length === 0) {
      lines.push("No scenes in the script.");
    } else {
      lines.push(
        "| Scene | Action blocks | Action words | Spoken words | " +
          "Action share | Opens | Closes |",
      );
      lines.push("| --- | ---: | ---: | ---: | ---: | --- | --- |");
      const maxScenes = options.maxScenes ?? report.scenes.length;
      const shown = report.scenes.slice(0, Math.max(0, maxScenes));
      for (const row of shown) {
        const label = row.sceneIndex === null
          ? "Prelude"
          : `${row.sceneNumber} — ${cell(row.heading ?? "")}`;
        lines.push(
          `| ${label} | ${row.actionBlocks} | ${row.actionWords} | ` +
            `${row.spokenWords} | ${percent(row.actionWordShare)} | ` +
            `${row.openingElementType ?? "—"} | ` +
            `${row.closingElementType ?? "—"} |`,
        );
      }
      if (report.scenes.length > shown.length) {
        lines.push("");
        lines.push(
          `…and ${report.scenes.length - shown.length} more scene(s).`);
      }
    }
    lines.push("");
  }

  if (options.includeSpeakers !== false) {
    lines.push("## Speakers named in action");
    lines.push("");
    if (report.speakers.length === 0) {
      lines.push("No speakers in the script.");
    } else {
      lines.push(
        "| Speaker | Speeches | Spoken words | Action mentions | " +
          "Blocks naming | Introduction order |",
      );
      lines.push("| --- | ---: | ---: | ---: | ---: | --- |");
      const maxSpeakers = options.maxSpeakers ?? report.speakers.length;
      const shown = report.speakers.slice(0, Math.max(0, maxSpeakers));
      for (const speaker of shown) {
        lines.push(
          `| ${cell(speaker.speaker)} | ${speaker.speeches} | ` +
            `${speaker.spokenWords} | ${speaker.actionMentions} | ` +
            `${speaker.actionBlocksNaming} | ` +
            `${speaker.introductionOrder} |`,
        );
      }
      if (report.speakers.length > shown.length) {
        lines.push("");
        lines.push(
          `…and ${report.speakers.length - shown.length} more speaker(s).`);
      }
    }
    lines.push("");
  }

  lines.push("## ALL-CAPS candidates");
  lines.push("");
  if (report.capsCandidates.length === 0) {
    lines.push("No caps candidates: every caps token matches a " +
      "speaker or format vocabulary.");
  } else {
    lines.push("| Token | Occurrences | Blocks | First element | " +
      "Introduction form |");
    lines.push("| --- | ---: | ---: | ---: | --- |");
    const maxCaps = options.maxCapsCandidates ??
      report.capsCandidates.length;
    const shown = report.capsCandidates.slice(0, Math.max(0, maxCaps));
    for (const candidate of shown) {
      lines.push(
        `| ${cell(candidate.token)} | ${candidate.occurrences} | ` +
          `${candidate.blocks} | ${candidate.firstElementIndex} | ` +
          `${candidate.introductionElements.length > 0 ? "yes" : "no"} |`,
      );
    }
    if (report.capsCandidates.length > shown.length) {
      lines.push("");
      lines.push(
        `…and ${report.capsCandidates.length - shown.length} ` +
          "more caps candidate(s).");
    }
  }
  lines.push("");

  lines.push("## Repeated phrases");
  lines.push("");
  if (report.repeatedPhrases.length === 0) {
    lines.push("No three-word phrase repeats at the stated threshold.");
  } else {
    const maxPhrases = options.maxRepeatedPhrases ??
      report.repeatedPhrases.length;
    const shown = report.repeatedPhrases.slice(
      0, Math.max(0, maxPhrases));
    for (const phrase of shown) {
      lines.push(
        `- "${cell(phrase.phrase)}" ×${phrase.occurrences} ` +
          `(blocks ${phrase.blockIndexes.join(", ")})`,
      );
    }
    if (report.repeatedPhrases.length > shown.length) {
      lines.push(
        `…and ${report.repeatedPhrases.length - shown.length} ` +
          "more repeated phrase(s).");
    }
  }
  if (report.duplicateSentences.length > 0) {
    lines.push("");
    lines.push("Duplicate sentences:");
    for (const duplicate of report.duplicateSentences) {
      lines.push(
        `- "${cell(duplicate.example)}" ×${duplicate.occurrences} ` +
          `(blocks ${duplicate.blockIndexes.join(", ")})`,
      );
    }
  }
  lines.push("");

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
