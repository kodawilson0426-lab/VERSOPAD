// VersoPad Word Lab morphology families (wave 12, lane 7) — original
// logic, no external assets or datasets.
//
// Descriptive, not prescriptive: this module describes how present-day
// English words can be *read* as a stem plus prefixes/suffixes
// (un- + break + -able, hope + -less + -ness) so a writer can see and
// build word families. It makes no correctness judgment, treats
// variety spellings (-ize / -ise) as equals, and is not etymology:
// a segmentation is a spelling-based candidate reading of the word
// as it stands now, never a claim about where the word came from.
// Where spelling alone cannot decide (-er = bigger or singer?),
// the ambiguity is reported instead of resolved by fiat, and words
// whose apparent affix is not a living part of the word for most
// speakers today (king, uncle, butter, understand) are left whole
// as opaque rather than carved up into false families.
//
// Pure functions over caller-supplied word lists, like ./modes: the
// caller may pass `knownWords` (dictionary words, saved words, or a
// document's vocabulary). A stem attested in that list raises
// confidence and unlocks the most ambiguous readings (-y adjectives,
// -ise spellings); absence from a partial list never proves a word
// does not exist, so unattested readings stay labeled candidates.

import { clampLimit, cleanWordList, normalizeWord } from "./modes";

// ---------------------------------------------------------------------------
// Types
// ---------------------------------------------------------------------------

export type AffixKind = "prefix" | "suffix";
/** Inflection changes form (runs/ran); derivation builds a new word. */
export type AffixRole = "inflectional" | "derivational";
export type MorphologyConfidence = "high" | "medium" | "low";
export type WordFamilyRelation =
  | "base"
  | "inflected"
  | "derived"
  | "prefixed"
  | "prefixed-derived"
  | "compound";

export interface AffixInfo {
  /** Canonical display form, e.g. "un-" or "-ness". */
  display: string;
  kind: AffixKind;
  role: AffixRole;
  /** What the affix commonly contributes, in plain descriptive terms. */
  gloss: string;
}

export interface MorphemeSegment {
  /** Surface text as it appears in the word (may differ by spelling). */
  text: string;
  /** Canonical display form, e.g. "un-", "-ness", or the stem itself. */
  display: string;
  kind: "root" | AffixKind;
  role: AffixRole;
  /** What this part commonly contributes, in plain descriptive terms. */
  gloss: string;
  /** Spelling adjustment between stem and affix, when one applies. */
  adjustment?: string;
}

export interface MorphologyOptions {
  /**
   * Words the caller knows exist (dictionary, saved words, document
   * vocabulary). Attested stems raise confidence; the list is never
   * treated as proof that an unlisted form is not a word.
   */
  knownWords?: readonly string[];
}

export interface WordMorphology {
  /** Normalized word as analyzed. */
  word: string;
  /** Stem the family groups under (restored spelling, e.g. "happy"). */
  root: string;
  /** Segments in reading order: prefixes, root, suffixes inner→outer. */
  segments: MorphemeSegment[];
  prefixes: MorphemeSegment[];
  suffixes: MorphemeSegment[];
  /** "un- + break + -able" — the candidate reading, for display. */
  label: string;
  relation: WordFamilyRelation;
  confidence: MorphologyConfidence;
  /** True when no living affix is claimed (king, uncle, understand). */
  opaque: boolean;
  /** True for listed irregular forms (children → child, went → go). */
  irregular: boolean;
  /** Spelling adjustments seen, e.g. "y → i before -ness". */
  adjustments: string[];
  /** Readings spelling alone cannot decide between. */
  ambiguities: string[];
  notes: string[];
}

export interface WordFamilyMember {
  word: string;
  relation: WordFamilyRelation;
  label: string;
  confidence: MorphologyConfidence;
  /** False only for a query word added by findWordFamily. */
  inList: boolean;
  analysis: WordMorphology;
}

export interface WordFamily {
  /** Shared stem the members group under. */
  root: string;
  members: WordFamilyMember[];
  size: number;
  /** Canonical affixes used across the family, alphabetical. */
  prefixesUsed: string[];
  suffixesUsed: string[];
  /** Plain descriptive summary; never a correctness statement. */
  summary: string;
}

export interface WordFamilyGrouping {
  families: WordFamily[];
  /** Words with no family mate in the list, alphabetical. */
  singletons: string[];
  totalWords: number;
}

export interface GroupWordFamiliesOptions {
  /** Minimum family size to report (default 2). */
  minFamilySize?: number;
  /** Report one-word families too (default false). */
  includeSingletons?: boolean;
  limit?: number;
}

// ---------------------------------------------------------------------------
// Affix tables (descriptive glosses; original wording)
// ---------------------------------------------------------------------------

interface SuffixRule {
  pattern: string;
  display: string;
  role: AffixRole;
  gloss: string;
  minStem: number;
  /** Bound/Latinate readings stay low-confidence without attestation. */
  bound?: boolean;
  ambiguity?: string;
  guard?: (stem: string, known: ReadonlySet<string>) => boolean;
  restore?: (stem: string) => { root: string; adjustment?: string };
}

interface PrefixRule {
  form: string;
  gloss: string;
  bound?: boolean;
  guard?: (stem: string, known: ReadonlySet<string>) => boolean;
}

const UNDOUBLE = new Set(["bb", "dd", "ff", "gg", "mm", "nn", "pp", "rr", "tt", "zz"]);
const SHORT_STEMS = new Set(["be", "do", "go"]);

function hasVowelOrY(s: string): boolean {
  return /[aeiouy]/.test(s);
}

/** Restore a silent e dropped before a vowel-initial suffix. */
function restoreSilentE(stem: string): { root: string; adjustment?: string } {
  if (/^[aeiou]s$/.test(stem)) {
    return { root: `${stem}e`, adjustment: "silent e dropped" };
  }
  if (stem.endsWith("v") || stem.endsWith("z")) {
    return { root: `${stem}e`, adjustment: "silent e dropped" };
  }
  // Single-vowel-group CVC: making→make, hoping→hope. Longer stems
  // are usually complete already (lingering→linger).
  if (/[^aeiou][aeiou][^aeiouwxy]$/.test(stem)) {
    const groups = stem.match(/[aeiou]+/g)?.length ?? 0;
    if (groups === 1) return { root: `${stem}e`, adjustment: "silent e dropped" };
  }
  return { root: stem };
}

function undoubleOrRestoreE(stem: string): { root: string; adjustment?: string } {
  if (UNDOUBLE.has(stem.slice(-2))) {
    return { root: stem.slice(0, -1), adjustment: "final consonant doubled" };
  }
  if (/[^aeiou]l$/.test(stem) && stem.length >= 4) {
    return { root: `${stem}e`, adjustment: "silent e dropped" };
  }
  return restoreSilentE(stem);
}

function yRestore(stem: string): { root: string; adjustment: string } {
  return { root: `${stem}y`, adjustment: "y → i" };
}

const ER_AMBIGUITY =
  "-er can mark comparison (bigger) or a doer (singer); spelling alone does not decide.";
const S_AMBIGUITY =
  "-s can mark a plural, a third-person verb form, or possession; context decides.";
const ING_AMBIGUITY =
  "-ing can mark an ongoing action or a noun-like form (the singing); context decides.";

const SUFFIX_RULES: readonly SuffixRule[] = [
  // Spelling-variant verb endings first (longest patterns win anyway).
  { pattern: "isation", display: "-isation", role: "derivational", minStem: 4,
    gloss: "the act or result of making or becoming",
    guard: (_s, known) => known.size > 0 },
  { pattern: "ised", display: "-ised", role: "inflectional", minStem: 4,
    gloss: "past form of an -ise verb (variety spelling of -ized)",
    guard: (_s, known) => known.size > 0 },
  { pattern: "ising", display: "-ising", role: "inflectional", minStem: 4,
    gloss: "ongoing form of an -ise verb (variety spelling of -izing)",
    guard: (_s, known) => known.size > 0 },
  { pattern: "iness", display: "-ness", role: "derivational", minStem: 3,
    gloss: "the quality or state of being", restore: yRestore },
  { pattern: "lessly", display: "-less + -ly", role: "derivational", minStem: 3,
    gloss: "in a way without" },
  { pattern: "ation", display: "-ation", role: "derivational", minStem: 3,
    gloss: "the act, process, or result of",
    guard: (stem) => /(?:iz|is|at|pt|ct)$/.test(stem),
    restore: (stem) =>
      /(?:iz|is|at)$/.test(stem)
        ? { root: `${stem}e`, adjustment: "silent e dropped" }
        : { root: stem } },
  { pattern: "wards", display: "-wards", role: "derivational", minStem: 4,
    gloss: "in the direction of" },
  { pattern: "proof", display: "-proof", role: "derivational", minStem: 3,
    gloss: "resistant to, protected against" },
  { pattern: "ness", display: "-ness", role: "derivational", minStem: 3,
    gloss: "the quality or state of being" },
  { pattern: "less", display: "-less", role: "derivational", minStem: 3,
    gloss: "without, lacking" },
  { pattern: "ment", display: "-ment", role: "derivational", minStem: 3,
    gloss: "the act, result, or means of",
    restore: (stem) =>
      /[gu]$/.test(stem) && !stem.endsWith("ng")
        ? { root: `${stem}e`, adjustment: "silent e dropped" }
        : { root: stem } },
  { pattern: "ship", display: "-ship", role: "derivational", minStem: 3,
    gloss: "a state, role, or relationship" },
  { pattern: "hood", display: "-hood", role: "derivational", minStem: 3,
    gloss: "a state, condition, or community" },
  { pattern: "like", display: "-like", role: "derivational", minStem: 3,
    gloss: "resembling, in the manner of" },
  { pattern: "wise", display: "-wise", role: "derivational", minStem: 3,
    gloss: "in the manner or direction of" },
  { pattern: "wide", display: "-wide", role: "derivational", minStem: 3,
    gloss: "across the whole of" },
  { pattern: "long", display: "-long", role: "derivational", minStem: 3,
    gloss: "lasting the whole of" },
  { pattern: "free", display: "-free", role: "derivational", minStem: 3,
    gloss: "without, free of" },
  { pattern: "some", display: "-some", role: "derivational", minStem: 3,
    gloss: "having the quality of, tending to" },
  { pattern: "able", display: "-able", role: "derivational", minStem: 2,
    gloss: "able to be, fit to be", restore: restoreSilentE },
  { pattern: "ible", display: "-ible", role: "derivational", minStem: 3,
    gloss: "able to be, fit to be", bound: true },
  { pattern: "ance", display: "-ance", role: "derivational", minStem: 5,
    gloss: "a state, quality, or act of", bound: true },
  { pattern: "ence", display: "-ence", role: "derivational", minStem: 5,
    gloss: "a state, quality, or act of", bound: true },
  { pattern: "ling", display: "-ling", role: "derivational", minStem: 3,
    gloss: "a small or young one",
    guard: (stem) => /[^aeiou]$/.test(stem) && !UNDOUBLE.has(stem.slice(-2)) },
  { pattern: "ette", display: "-ette", role: "derivational", minStem: 3,
    gloss: "a small one" },
  { pattern: "iest", display: "-est", role: "inflectional", minStem: 3,
    gloss: "most (superlative)", restore: yRestore },
  { pattern: "ying", display: "-ing", role: "inflectional", minStem: 1,
    gloss: "ongoing action or noun-like form", ambiguity: ING_AMBIGUITY,
    restore: (stem) =>
      stem.length === 1
        ? { root: `${stem}ie`, adjustment: "ie → y" }
        : { root: `${stem}y`, adjustment: "y kept before -ing" } },
  { pattern: "ing", display: "-ing", role: "inflectional", minStem: 3,
    gloss: "ongoing action or noun-like form", ambiguity: ING_AMBIGUITY,
    restore: undoubleOrRestoreE },
  { pattern: "ies", display: "-s", role: "inflectional", minStem: 2,
    gloss: "plural or third-person form", ambiguity: S_AMBIGUITY,
    restore: yRestore },
  { pattern: "ied", display: "-ed", role: "inflectional", minStem: 3,
    gloss: "past form", restore: yRestore },
  { pattern: "ier", display: "-er", role: "inflectional", minStem: 3,
    gloss: "more (comparative)", ambiguity: ER_AMBIGUITY, restore: yRestore },
  { pattern: "ily", display: "-ly", role: "derivational", minStem: 3,
    gloss: "in a … way", restore: yRestore },
  { pattern: "ery", display: "-ery", role: "derivational", minStem: 3,
    gloss: "a place, practice, or collection connected with",
    restore: (stem) => {
      if (UNDOUBLE.has(stem.slice(-2))) {
        return { root: stem.slice(0, -1), adjustment: "final consonant doubled" };
      }
      if (stem.endsWith("v")) return { root: `${stem}er`, adjustment: "-er stem" };
      return restoreSilentE(stem);
    } },
  { pattern: "ary", display: "-ary", role: "derivational", minStem: 4,
    gloss: "connected with", bound: true,
    guard: (stem, known) => known.has(`${stem}e`) || known.has(stem),
    restore: (stem) => ({ root: `${stem}e`, adjustment: "silent e dropped" }) },
  { pattern: "ian", display: "-ian", role: "derivational", minStem: 4,
    gloss: "a person connected with",
    guard: (stem) => stem.endsWith("c") },
  { pattern: "ion", display: "-ion", role: "derivational", minStem: 3,
    gloss: "the act, process, or result of", bound: true,
    guard: (stem) => /[ts]$/.test(stem),
    restore: (stem) =>
      stem.endsWith("at")
        ? { root: `${stem}e`, adjustment: "silent e dropped" }
        : { root: stem } },
  { pattern: "ive", display: "-ive", role: "derivational", minStem: 4,
    gloss: "having the nature or tendency of", bound: true,
    restore: (stem) =>
      stem.endsWith("at") || stem.endsWith("v")
        ? { root: `${stem}e`, adjustment: "silent e dropped" }
        : { root: stem } },
  { pattern: "ate", display: "-ate", role: "derivational", minStem: 4,
    gloss: "to make, do, or become", bound: true,
    restore: (stem) =>
      stem.endsWith("v")
        ? { root: `${stem}e`, adjustment: "silent e dropped" }
        : { root: stem } },
  { pattern: "ity", display: "-ity", role: "derivational", minStem: 3,
    gloss: "the quality or state of being", bound: true,
    restore: (stem) => {
      if (stem.endsWith("bil")) {
        return { root: `${stem.slice(0, -2)}le`, adjustment: "-ble → -bil-" };
      }
      return restoreSilentE(stem);
    } },
  { pattern: "ous", display: "-ous", role: "derivational", minStem: 3,
    gloss: "full of, having", restore: restoreSilentE },
  { pattern: "ful", display: "-ful", role: "derivational", minStem: 3,
    gloss: "full of, having" },
  { pattern: "ish", display: "-ish", role: "derivational", minStem: 3,
    gloss: "somewhat, like, belonging to" },
  { pattern: "ist", display: "-ist", role: "derivational", minStem: 3,
    gloss: "a person who does or believes" },
  { pattern: "ism", display: "-ism", role: "derivational", minStem: 3,
    gloss: "a belief, practice, or quality" },
  { pattern: "ize", display: "-ize", role: "derivational", minStem: 4,
    gloss: "to make, become, or treat as" },
  { pattern: "ise", display: "-ise", role: "derivational", minStem: 4,
    gloss: "to make, become, or treat as (variety spelling of -ize)",
    guard: (stem, known) => known.has(stem) },
  { pattern: "ify", display: "-ify", role: "derivational", minStem: 3,
    gloss: "to make or become",
    restore: (stem) => {
      const mapped: Record<string, string> = {
        beaut: "beauty", qual: "quality", ident: "identity",
      };
      if (mapped[stem]) return { root: mapped[stem], adjustment: "stem respelled" };
      return stem.endsWith("pl")
        ? { root: `${stem}e`, adjustment: "silent e dropped" }
        : { root: stem };
    } },
  { pattern: "dom", display: "-dom", role: "derivational", minStem: 3,
    gloss: "a state, realm, or condition" },
  { pattern: "let", display: "-let", role: "derivational", minStem: 3,
    gloss: "a small one", guard: (stem) => /[^aeiou]$/.test(stem) },
  { pattern: "age", display: "-age", role: "derivational", minStem: 4,
    gloss: "an act, result, or collection of", bound: true,
    restore: (stem) =>
      stem.endsWith("i") ? yRestore(stem.slice(0, -1)) : restoreSilentE(stem) },
  { pattern: "ure", display: "-ure", role: "derivational", minStem: 4,
    gloss: "an act, result, or state of", bound: true,
    restore: restoreSilentE },
  { pattern: "ant", display: "-ant", role: "derivational", minStem: 5,
    gloss: "doing or being", bound: true,
    restore: (stem) =>
      stem.endsWith("s") ? { root: `${stem}e`, adjustment: "silent e dropped" } : { root: stem } },
  { pattern: "ent", display: "-ent", role: "derivational", minStem: 5,
    gloss: "doing or being", bound: true },
  { pattern: "ward", display: "-ward", role: "derivational", minStem: 4,
    gloss: "in the direction of" },
  { pattern: "est", display: "-est", role: "inflectional", minStem: 3,
    gloss: "most (superlative)", restore: undoubleOrRestoreE },
  { pattern: "ed", display: "-ed", role: "inflectional", minStem: 3,
    gloss: "past form",
    restore: (stem) => {
      if (UNDOUBLE.has(stem.slice(-2))) {
        return { root: stem.slice(0, -1), adjustment: "final consonant doubled" };
      }
      if (stem.endsWith("e")) return { root: `${stem}e`, adjustment: "silent e kept" };
      if (stem.endsWith("i")) return { root: `${stem}e`, adjustment: "silent e dropped" };
      return restoreSilentE(stem);
    } },
  { pattern: "es", display: "-es", role: "inflectional", minStem: 2,
    gloss: "plural or third-person form", ambiguity: S_AMBIGUITY,
    guard: (stem) => /(?:s|x|z|ch|sh|o)$/.test(stem),
    restore: (stem) =>
      stem.endsWith("o") && stem.length === 3
        ? { root: `${stem}e`, adjustment: "silent e dropped" }
        : { root: stem } },
  { pattern: "er", display: "-er", role: "derivational", minStem: 3,
    gloss: "more (comparative), or a person or thing that does",
    ambiguity: ER_AMBIGUITY, restore: undoubleOrRestoreE },
  { pattern: "en", display: "-en", role: "derivational", minStem: 3,
    gloss: "to make or become; also a past-participle ending",
    ambiguity:
      "-en can form a verb (widen) or mark a participle (broken); context decides.",
    restore: (stem) =>
      stem.endsWith("ok")
        ? { root: `${stem}e`, adjustment: "silent e dropped" }
        : restoreSilentE(stem) },
  { pattern: "al", display: "-al", role: "derivational", minStem: 4,
    gloss: "connected with, of the nature of", bound: true,
    guard: (stem) => !stem.endsWith("g") },
  { pattern: "ic", display: "-ic", role: "derivational", minStem: 4,
    gloss: "connected with, of the nature of", bound: true },
  { pattern: "or", display: "-or", role: "derivational", minStem: 3,
    gloss: "a person or thing that does", bound: true,
    guard: (stem) => stem.endsWith("t"),
    restore: (stem) =>
      stem.endsWith("at")
        ? { root: `${stem}e`, adjustment: "silent e dropped" }
        : { root: stem } },
  { pattern: "ee", display: "-ee", role: "derivational", minStem: 4,
    gloss: "a person who receives or is acted on",
    guard: (stem) => /[yng]$/.test(stem),
    restore: (stem) =>
      stem.endsWith("g") ? { root: `${stem}e`, adjustment: "silent e dropped" } : { root: stem } },
  { pattern: "th", display: "-th", role: "derivational", minStem: 4,
    gloss: "the act or quality of",
    guard: (stem) => /[wm]$/.test(stem) },
  { pattern: "ly", display: "-ly", role: "derivational", minStem: 3,
    gloss: "in a … way",
    restore: (stem) => (stem === "ful" ? { root: "full", adjustment: "l doubled in the stem" } : { root: stem }) },
  { pattern: "y", display: "-y", role: "derivational", minStem: 3,
    gloss: "having the quality of, full of",
    ambiguity:
      "-y can form an adjective (rainy) or be part of a noun (story); an attested stem is required here.",
    // Only with an attested stem: rainy/rain, sunny/sun. Without one
    // the word stays whole rather than guessing story → stor-.
    guard: (stem, known) =>
      known.has(stem) || (UNDOUBLE.has(stem.slice(-2)) && known.has(stem.slice(0, -1))),
    restore: (stem) =>
      UNDOUBLE.has(stem.slice(-2))
        ? { root: stem.slice(0, -1), adjustment: "final consonant doubled" }
        : { root: stem } },
  { pattern: "s", display: "-s", role: "inflectional", minStem: 3,
    gloss: "plural or third-person form", ambiguity: S_AMBIGUITY,
    guard: (stem, known) =>
      !/(?:ss|us|is|os)$/.test(`${stem}s`) &&
      (stem.length >= 3 || SHORT_STEMS.has(stem) || known.has(stem)) },
];

const PREFIX_RULES: readonly PrefixRule[] = [
  { form: "counter", gloss: "against, in return" },
  { form: "inter", gloss: "between, among" },
  { form: "trans", gloss: "across, through, beyond" },
  { form: "super", gloss: "above, beyond, more than" },
  { form: "under", gloss: "below, less than, not enough" },
  { form: "over", gloss: "above, too much, across" },
  { form: "anti", gloss: "against, opposing" },
  { form: "fore", gloss: "before, in front" },
  { form: "non", gloss: "not, without" },
  { form: "semi", gloss: "half, partly" },
  { form: "multi", gloss: "many" },
  { form: "micro", gloss: "very small" },
  { form: "macro", gloss: "large, large-scale" },
  { form: "auto", gloss: "self, by itself" },
  { form: "hyper", gloss: "excessively, beyond" },
  { form: "hypo", gloss: "under, less than normal", bound: true },
  { form: "ultra", gloss: "extremely, beyond" },
  { form: "extra", gloss: "outside, beyond" },
  { form: "intra", gloss: "within" },
  { form: "intro", gloss: "into, inward", bound: true },
  { form: "retro", gloss: "back, backward" },
  { form: "tele", gloss: "far, at a distance" },
  { form: "post", gloss: "after" },
  { form: "mis", gloss: "wrongly, badly" },
  { form: "dis", gloss: "apart, away, not, the opposite of" },
  { form: "pre", gloss: "before" },
  { form: "pro", gloss: "forward, in favor of", bound: true },
  { form: "sub", gloss: "under, below, secondary", bound: true },
  { form: "mid", gloss: "middle" },
  { form: "out", gloss: "out, beyond, more than" },
  { form: "uni", gloss: "one", bound: true },
  { form: "mono", gloss: "one, single" },
  { form: "poly", gloss: "many" },
  { form: "un", gloss: "not, the opposite of; reversing an action" },
  { form: "re", gloss: "again, back" },
  { form: "de", gloss: "down, away, removing, reversing" },
  { form: "ex", gloss: "out, former" },
  { form: "co", gloss: "together, jointly",
    guard: (stem, known) => /^[aeiou]/.test(stem) || known.has(stem) },
  { form: "bi", gloss: "two, twice" },
  { form: "tri", gloss: "three" },
  { form: "im", gloss: "not; in, into (spelled im- before p, b, m)", bound: true,
    guard: (stem) => /^[pbm]/.test(stem) },
  { form: "il", gloss: "not (spelled il- before l)", bound: true,
    guard: (stem) => stem.startsWith("l") },
  { form: "ir", gloss: "not (spelled ir- before r)", bound: true,
    guard: (stem) => stem.startsWith("r") },
  { form: "in", gloss: "not; in, into", bound: true },
];

/**
 * Words left whole: the apparent affix is not a living, separable
 * part of the word in present-day use, so carving it up would invent
 * a false family. A guard list, not a dictionary — absence from it
 * does not prove a segmentation is real, which is why confidence
 * and attestation are reported alongside every reading.
 */
export const SYNCHRONICALLY_OPAQUE_WORDS: readonly string[] = [
  "king", "ring", "thing", "string", "spring", "during", "morning",
  "evening", "ceiling", "sibling", "darling", "uncle", "union",
  "unique", "until", "under", "understand", "family", "apply",
  "supply", "reply", "imply", "early", "only", "mother", "father",
  "brother", "sister", "water", "paper", "letter", "butter",
  "finger", "corner", "dinner", "summer", "winter", "number",
  "member", "remember", "reason", "region", "recent", "receive",
  "respect", "result", "religion", "discuss", "distance", "present",
  "pretty", "promise", "problem", "develop", "decide", "example",
  "forget", "forgive", "listen", "often", "garden", "element",
  "moment", "comment", "document", "language", "village", "random",
  "seldom", "nation", "question", "mention", "doctor", "motor",
  "handsome", "news", "always", "perhaps", "series", "species",
  "indeed", "industry", "infant", "private", "chocolate", "coffee",
  "final", "animal", "capital", "music", "basic", "city", "unity",
  "awful", "unless", "bless", "table", "cable", "able", "over",
  "super", "middle", "surprise", "exercise", "library", "necessary",
  "mystery", "history", "story", "victory", "butterfly", "carpet",
  "understood", "awake", "alone", "alive", "asleep", "across",
  "legal", "regular", "possible", "discover", "recover", "cover",
  "danger", "linger", "hunger", "anger", "eager", "proper", "other",
  "after", "never", "ever", "river", "deliver", "consider",
  "together", "weather", "feather", "leather", "rather", "either",
  "neither", "whether", "forest", "honest", "modest", "interest",
  "exist", "coexist", "relate",
];
const OPAQUE = new Set(SYNCHRONICALLY_OPAQUE_WORDS);

/** Listed irregular forms: form → base, with the kind of form. */
const IRREGULAR_FORMS: Readonly<Record<string, { base: string; kind: string }>> = {
  children: { base: "child", kind: "irregular plural" },
  men: { base: "man", kind: "irregular plural" },
  women: { base: "woman", kind: "irregular plural" },
  feet: { base: "foot", kind: "irregular plural" },
  teeth: { base: "tooth", kind: "irregular plural" },
  geese: { base: "goose", kind: "irregular plural" },
  mice: { base: "mouse", kind: "irregular plural" },
  people: { base: "person", kind: "irregular plural" },
  went: { base: "go", kind: "irregular past form" },
  better: { base: "good", kind: "irregular comparative" },
  best: { base: "good", kind: "irregular superlative" },
  worse: { base: "bad", kind: "irregular comparative" },
  worst: { base: "bad", kind: "irregular superlative" },
  broke: { base: "break", kind: "irregular past form" },
  broken: { base: "break", kind: "irregular participle" },
  wrote: { base: "write", kind: "irregular past form" },
  written: { base: "write", kind: "irregular participle" },
  spoke: { base: "speak", kind: "irregular past form" },
  spoken: { base: "speak", kind: "irregular participle" },
  took: { base: "take", kind: "irregular past form" },
  taken: { base: "take", kind: "irregular participle" },
  chose: { base: "choose", kind: "irregular past form" },
  chosen: { base: "choose", kind: "irregular participle" },
  forgot: { base: "forget", kind: "irregular past form" },
  forgotten: { base: "forget", kind: "irregular participle" },
  gave: { base: "give", kind: "irregular past form" },
  given: { base: "give", kind: "irregular participle" },
  saw: { base: "see", kind: "irregular past form" },
  seen: { base: "see", kind: "irregular participle" },
  done: { base: "do", kind: "irregular participle" },
  gone: { base: "go", kind: "irregular participle" },
  knew: { base: "know", kind: "irregular past form" },
  known: { base: "know", kind: "irregular participle" },
  grew: { base: "grow", kind: "irregular past form" },
  grown: { base: "grow", kind: "irregular participle" },
  threw: { base: "throw", kind: "irregular past form" },
  thrown: { base: "throw", kind: "irregular participle" },
  drew: { base: "draw", kind: "irregular past form" },
  drawn: { base: "draw", kind: "irregular participle" },
};

/** Canonical affix inventory, for display in a Word Lab affix browser. */
export const WORD_FAMILY_PREFIXES: readonly AffixInfo[] = PREFIX_RULES.map(
  (rule) => ({ display: `${rule.form}-`, kind: "prefix", role: "derivational", gloss: rule.gloss }),
);
export const WORD_FAMILY_SUFFIXES: readonly AffixInfo[] = (() => {
  const seen = new Map<string, AffixInfo>();
  for (const rule of SUFFIX_RULES) {
    if (!seen.has(rule.display)) {
      seen.set(rule.display, {
        display: rule.display, kind: "suffix", role: rule.role, gloss: rule.gloss,
      });
    }
  }
  return [...seen.values()];
})();

// ---------------------------------------------------------------------------
// Single-word analysis
// ---------------------------------------------------------------------------

function knownSet(options: MorphologyOptions): Set<string> {
  return new Set(cleanWordList(options.knownWords ?? []));
}

interface SuffixHit {
  rule: SuffixRule;
  surfaceStem: string;
  root: string;
  adjustment?: string;
  attested: boolean;
}

function bestSuffix(
  stem: string,
  known: ReadonlySet<string>,
): SuffixHit | null {
  let best: SuffixHit | null = null;
  let bestScore = -1;
  for (const rule of SUFFIX_RULES) {
    if (!stem.endsWith(rule.pattern)) continue;
    const surfaceStem = stem.slice(0, -rule.pattern.length);
    if (!surfaceStem) continue;
    if (!hasVowelOrY(surfaceStem) && rule.pattern !== "ying") continue;
    if (rule.guard && !rule.guard(surfaceStem, known)) continue;
    const restored = rule.restore?.(surfaceStem) ?? { root: surfaceStem };
    const attested = known.has(restored.root);
    if (surfaceStem.length < rule.minStem && !attested && !SHORT_STEMS.has(restored.root)) {
      continue;
    }
    // Attested stem first, then the longest (most specific) pattern,
    // then a transparent reading over a bound one.
    const score =
      (attested ? 100 : 0) + rule.pattern.length * 2 + (rule.bound ? 0 : 1);
    if (score > bestScore) {
      bestScore = score;
      best = { rule, surfaceStem, root: restored.root, adjustment: restored.adjustment, attested };
    }
  }
  return best;
}

interface PrefixHit {
  rule: PrefixRule;
  stem: string;
  attested: boolean;
}

function bestPrefix(
  stem: string,
  known: ReadonlySet<string>,
): PrefixHit | null {
  let best: PrefixHit | null = null;
  let bestScore = -1;
  for (const rule of PREFIX_RULES) {
    if (!stem.startsWith(rule.form)) continue;
    const rest = stem.slice(rule.form.length);
    if (!rest || !hasVowelOrY(rest)) continue;
    if (rest.length < 3 && !SHORT_STEMS.has(rest) && !known.has(rest)) continue;
    if (rule.guard && !rule.guard(rest, known)) continue;
    const attested = known.has(rest);
    const score =
      (attested ? 100 : 0) + rule.form.length * 2 + (rule.bound ? 0 : 1);
    if (score > bestScore) {
      bestScore = score;
      best = { rule, stem: rest, attested };
    }
  }
  return best;
}

function rootSegment(root: string): MorphemeSegment {
  return {
    text: root, display: root, kind: "root", role: "derivational", gloss: "the stem the family shares",
  };
}

function finishAnalysis(
  word: string,
  root: string,
  prefixes: MorphemeSegment[],
  suffixes: MorphemeSegment[],
  extra: Partial<WordMorphology> & { confidence: MorphologyConfidence },
): WordMorphology {
  const segments = [...prefixes, rootSegment(root), ...suffixes];
  const label = segments
    .map((s) => (s.kind === "root" ? s.text : s.display))
    .join(" + ");
  const hasDerivational = suffixes.some((s) => s.role === "derivational");
  const relation: WordFamilyRelation =
    extra.relation ??
    (prefixes.length > 0 && hasDerivational
      ? "prefixed-derived"
      : prefixes.length > 0
        ? "prefixed"
        : hasDerivational
          ? "derived"
          : suffixes.length > 0
            ? "inflected"
            : "base");
  return {
    word, root, segments, prefixes, suffixes, label, relation,
    opaque: false, irregular: false,
    adjustments: [], ambiguities: [], notes: [],
    ...extra,
  };
}

/**
 * Analyze one word as stem + affixes. The result is a descriptive
 * candidate reading with a confidence label — never an etymology
 * and never a judgment that another form would be "more correct".
 */
export function analyzeWordMorphology(
  input: string,
  options: MorphologyOptions = {},
): WordMorphology {
  return analyzeWithKnown(input, knownSet(options));
}

function analyzeWithKnown(
  input: string,
  known: ReadonlySet<string>,
): WordMorphology {
  const word = normalizeWord(input).replace(/’/g, "'");
  if (!word) {
    return finishAnalysis("", "", [], [], {
      confidence: "low", opaque: true, label: "",
      notes: ["Nothing to analyze."],
    });
  }
  if (word.includes(" ")) {
    return finishAnalysis(word, word, [], [], {
      confidence: "low", opaque: true,
      notes: ["Phrases are treated as a whole; analyze each word for its family."],
    });
  }
  // Possessive: writer's → writer + 's (then writer itself analyzes).
  const possessive = /^(.+?)('s|s')$/.exec(word);
  if (possessive && possessive[1].length >= 2) {
    const inner = analyzeWithKnown(possessive[1], known);
    const seg: MorphemeSegment = {
      text: possessive[2], display: "'s", kind: "suffix",
      role: "inflectional", gloss: "possession",
    };
    return finishAnalysis(word, inner.root, inner.prefixes, [...inner.suffixes, seg], {
      confidence: inner.confidence,
      opaque: inner.opaque,
      adjustments: inner.adjustments,
      ambiguities: [...inner.ambiguities, S_AMBIGUITY],
      notes: inner.notes,
    });
  }
  if (word.includes("'")) {
    return finishAnalysis(word, word, [], [], {
      confidence: "medium", opaque: true,
      notes: ["Contractions are treated as a whole word."],
    });
  }
  if (word.includes("-")) {
    const parts = word.split("-").filter(Boolean);
    if (parts.length >= 2) {
      const analyses = parts.map((part) => analyzeWithKnown(part, known));
      const head = analyses[analyses.length - 1];
      const segments = analyses.flatMap((a) => a.segments);
      const label = analyses.map((a) => a.label).join(" + ");
      return {
        word, root: head.root, segments,
        prefixes: head.prefixes, suffixes: head.suffixes,
        label, relation: "compound",
        confidence: analyses.some((a) => a.confidence === "low") ? "low" : "medium",
        opaque: false, irregular: false,
        adjustments: analyses.flatMap((a) => a.adjustments),
        ambiguities: analyses.flatMap((a) => a.ambiguities),
        notes: ["Hyphenated compound; it groups with its head (last part)."],
      };
    }
  }
  if (!/^[a-z]+$/.test(word)) {
    return finishAnalysis(word, word, [], [], {
      confidence: "low", opaque: true,
      notes: ["Only plain letter words are segmented; this is left whole."],
    });
  }
  const irregular = IRREGULAR_FORMS[word];
  if (irregular) {
    const seg: MorphemeSegment = {
      text: word, display: `(${irregular.kind})`, kind: "suffix",
      role: "inflectional", gloss: irregular.kind,
    };
    return finishAnalysis(word, irregular.base, [], [seg], {
      confidence: "high", irregular: true, relation: "inflected",
      label: `${word} → ${irregular.base} (${irregular.kind})`,
      notes: ["A listed irregular form; the spelling does not show the stem."],
    });
  }
  if (OPAQUE.has(word)) {
    return finishAnalysis(word, word, [], [], {
      confidence: "high", opaque: true,
      notes: [
        "Left whole: the apparent affix is not a separable part of this word in present-day use.",
      ],
    });
  }

  // Strip suffixes outer→inner, then prefixes outer→inner. Stopping
  // at an opaque stem keeps kingdom → king (not k- + -ing) and
  // singer → sing.
  let stem = word;
  const prefixHits: PrefixHit[] = [];
  // A prefix strips first when what remains is a known whole word,
  // so impossible reads im- + possible (not im- + poss- + -ible),
  // illegal reads il- + legal, unable reads un- + able, and
  // international reads inter- + national before -al is considered.
  // Longest prefix wins; without attestation, suffixes strip first
  // (unbreakable → unbreak + -able → break) as below.
  let firstPrefix: PrefixHit | null = null;
  for (const rule of PREFIX_RULES) {
    if (!stem.startsWith(rule.form)) continue;
    const rest = stem.slice(rule.form.length);
    if (rest.length < 3 && !SHORT_STEMS.has(rest)) continue;
    if (rule.guard && !rule.guard(rest, known)) continue;
    if (!OPAQUE.has(rest) && !known.has(rest)) continue;
    if (!firstPrefix || rule.form.length > firstPrefix.rule.form.length) {
      firstPrefix = { rule, stem: rest, attested: known.has(rest) };
    }
  }
  if (firstPrefix) {
    prefixHits.push(firstPrefix);
    stem = firstPrefix.stem;
  }
  const suffixHits: SuffixHit[] = [];
  for (let i = 0; i < 5 && !OPAQUE.has(stem); i += 1) {
    const hit = bestSuffix(stem, known);
    if (!hit) break;
    suffixHits.push(hit);
    stem = hit.root;
  }
  for (let i = 0; i < 3 && !OPAQUE.has(stem); i += 1) {
    const hit = bestPrefix(stem, known);
    if (!hit) break;
    prefixHits.push(hit);
    stem = hit.stem;
  }
  // An irregular stem under affixes still groups with its base:
  // unbroken → un- + broke + -en reads under break.
  let root = stem;
  const rootAlias = IRREGULAR_FORMS[root];
  const aliased = rootAlias !== undefined && root !== word;
  if (aliased) root = rootAlias.base;

  const prefixes: MorphemeSegment[] = prefixHits.map((hit) => ({
    text: hit.rule.form, display: `${hit.rule.form}-`, kind: "prefix",
    role: "derivational", gloss: hit.rule.gloss,
  }));
  // Suffixes read inner→outer, the reverse of stripping order.
  const suffixes: MorphemeSegment[] = [...suffixHits].reverse().map((hit) => ({
    text: hit.rule.pattern, display: hit.rule.display, kind: "suffix",
    role: hit.rule.role, gloss: hit.rule.gloss,
    ...(hit.adjustment ? { adjustment: hit.adjustment } : {}),
  }));

  const adjustments = suffixHits
    .filter((hit) => hit.adjustment)
    .map((hit) => `${hit.adjustment} before ${hit.rule.display}`);
  const ambiguities: string[] = [];
  for (const hit of suffixHits) {
    if (hit.rule.ambiguity && !ambiguities.includes(hit.rule.ambiguity)) {
      ambiguities.push(hit.rule.ambiguity);
    }
    // hop + -ing vs hope + -ing: both stems attested, say so.
    if (
      hit.surfaceStem !== hit.root &&
      known.has(hit.surfaceStem) &&
      known.has(hit.root)
    ) {
      ambiguities.push(
        `Both “${hit.surfaceStem}” and “${hit.root}” are in the known list, so this could group with either family.`,
      );
    }
  }
  const notes: string[] = [];
  if (aliased) {
    notes.push(`The stem “${stem}” is an irregular form of “${root}”, so this groups with the ${root} family.`);
  }
  const bound =
    suffixHits.some((hit) => hit.rule.bound) ||
    prefixHits.some((hit) => hit.rule.bound);
  if (bound) {
    notes.push(
      "Part of this reading is a bound stem that may not stand alone in current use.",
    );
  }
  if (suffixHits.some((hit) => hit.rule.display.includes("ise"))) {
    notes.push(
      "The -ise spelling is a variety spelling; -ize is also used and neither is treated as more correct.",
    );
  }
  const rootAttested = known.has(root);
  const hasAffix = prefixes.length + suffixes.length > 0;
  if (!hasAffix) {
    notes.push(
      "No productive affix recognized; treated as its own stem. That is not a claim about its history.",
    );
  }
  const confidence: MorphologyConfidence = !hasAffix
    ? "medium"
    : bound
      ? rootAttested
        ? "medium"
        : "low"
      : rootAttested
        ? "high"
        : "medium";
  return finishAnalysis(word, root, prefixes, suffixes, {
    confidence, adjustments, ambiguities, notes,
  });
}

/** The stem a word groups under, e.g. happiness → "happy". */
export function wordFamilyKey(
  word: string,
  options: MorphologyOptions = {},
): string {
  return analyzeWordMorphology(word, options).root;
}

/** One descriptive sentence about a word's makeup. */
export function describeMorphology(
  word: string,
  options: MorphologyOptions = {},
): string {
  const a = analyzeWordMorphology(word, options);
  if (!a.word) return "Nothing to describe.";
  if (a.opaque || (a.prefixes.length === 0 && a.suffixes.length === 0)) {
    return `“${a.word}” is treated as its own stem here (${a.notes[0] ?? "no affix claimed"}) This describes present-day spelling, not the word's history.`;
  }
  const parts = a.segments
    .map((s) =>
      s.kind === "root"
        ? `${s.text} (the shared stem)`
        : `${s.display} (${s.gloss})`,
    )
    .join(" + ");
  const ambiguity = a.ambiguities.length
    ? ` ${a.ambiguities.join(" ")}`
    : "";
  return `“${a.word}” can be read as ${parts} — ${a.confidence} confidence as a spelling-based reading, not an etymology or a correctness judgment.${ambiguity}`;
}

// ---------------------------------------------------------------------------
// Families over a word list
// ---------------------------------------------------------------------------

const RELATION_RANK: Record<WordFamilyRelation, number> = {
  base: 0, inflected: 1, derived: 2, prefixed: 3,
  "prefixed-derived": 4, compound: 5,
};

function buildFamily(root: string, members: WordFamilyMember[]): WordFamily {
  const sorted = [...members].sort(
    (a, b) =>
      RELATION_RANK[a.relation] - RELATION_RANK[b.relation] ||
      a.word.localeCompare(b.word),
  );
  const prefixesUsed = [...new Set(sorted.flatMap((m) => m.analysis.prefixes.map((p) => p.display)))].sort();
  const suffixesUsed = [...new Set(sorted.flatMap((m) => m.analysis.suffixes.map((s) => s.display)))].sort();
  const byRelation = (relation: WordFamilyRelation) =>
    sorted.filter((m) => m.relation === relation).map((m) => m.word);
  const clauses: string[] = [];
  const base = byRelation("base");
  if (base.length) clauses.push(`base ${base.join(", ")}`);
  const inflected = byRelation("inflected");
  if (inflected.length) clauses.push(`inflected ${inflected.join(", ")}`);
  const rest = sorted
    .filter((m) => !["base", "inflected"].includes(m.relation))
    .map((m) => m.word);
  if (rest.length) clauses.push(`built forms ${rest.join(", ")}`);
  return {
    root, members: sorted, size: sorted.length, prefixesUsed, suffixesUsed,
    summary: `${sorted.length} word${sorted.length === 1 ? "" : "s"} share the stem “${root}”: ${clauses.join("; ")}.`,
  };
}

function memberOf(
  analysis: WordMorphology,
  inList: boolean,
): WordFamilyMember {
  return {
    word: analysis.word, relation: analysis.relation,
    label: analysis.label, confidence: analysis.confidence,
    inList, analysis,
  };
}

/**
 * Group a word list into morphology families. The list itself is the
 * attestation source, so a stem present in the list anchors its
 * family (rainy groups with rain when both are listed).
 */
export function groupWordFamilies(
  words: readonly string[],
  options: GroupWordFamiliesOptions = {},
): WordFamilyGrouping {
  const list = cleanWordList(words);
  const known = new Set(list);
  const byRoot = new Map<string, WordFamilyMember[]>();
  for (const word of list) {
    const analysis = analyzeWithKnown(word, known);
    const bucket = byRoot.get(analysis.root);
    const member = memberOf(analysis, true);
    if (bucket) bucket.push(member);
    else byRoot.set(analysis.root, [member]);
  }
  const minSize = Math.max(
    1,
    options.includeSingletons ? 1 : (options.minFamilySize ?? 2),
  );
  const families: WordFamily[] = [];
  const singletons: string[] = [];
  for (const [root, members] of byRoot) {
    if (members.length >= minSize) families.push(buildFamily(root, members));
    else singletons.push(...members.map((m) => m.word));
  }
  families.sort(
    (a, b) => b.size - a.size || a.root.localeCompare(b.root),
  );
  singletons.sort();
  return {
    families: families.slice(0, clampLimit(options.limit, 200)),
    singletons,
    totalWords: list.length,
  };
}

/**
 * The family of `query` within `words`. The query is included as a
 * member (flagged inList:false) even when the list lacks it, so the
 * writer sees where their word would sit.
 */
export function findWordFamily(
  query: string,
  words: readonly string[],
  options: MorphologyOptions = {},
): WordFamily {
  const list = cleanWordList(words);
  const known = new Set([...list, ...cleanWordList(options.knownWords ?? [])]);
  const queryAnalysis = analyzeWithKnown(query, known);
  const members: WordFamilyMember[] = [];
  let querySeen = false;
  for (const word of list) {
    const analysis = analyzeWithKnown(word, known);
    if (analysis.root !== queryAnalysis.root) continue;
    if (word === queryAnalysis.word) querySeen = true;
    members.push(memberOf(analysis, true));
  }
  if (!querySeen && queryAnalysis.word) {
    members.push(memberOf(queryAnalysis, false));
  }
  return buildFamily(queryAnalysis.root, members);
}

export interface MorphologyComparison {
  sameFamily: boolean;
  sharedRoot: string | null;
  a: WordMorphology;
  b: WordMorphology;
  description: string;
}

/** Do two words read as members of one family? Descriptive answer. */
export function compareWordMorphology(
  a: string,
  b: string,
  options: MorphologyOptions = {},
): MorphologyComparison {
  const known = [...(options.knownWords ?? []), a, b];
  const analysisA = analyzeWordMorphology(a, { knownWords: known });
  const analysisB = analyzeWordMorphology(b, { knownWords: known });
  const sameFamily =
    analysisA.root !== "" && analysisA.root === analysisB.root;
  return {
    sameFamily,
    sharedRoot: sameFamily ? analysisA.root : null,
    a: analysisA,
    b: analysisB,
    description: sameFamily
      ? `“${analysisA.word}” (${analysisA.label}) and “${analysisB.word}” (${analysisB.label}) share the stem “${analysisA.root}”.`
      : `“${analysisA.word}” groups under “${analysisA.root}” and “${analysisB.word}” under “${analysisB.root}”; no shared stem is claimed from spelling alone.`,
  };
}

// ---------------------------------------------------------------------------
// Affix profile of a list / document vocabulary
// ---------------------------------------------------------------------------

export interface AffixUse {
  display: string;
  kind: AffixKind;
  gloss: string;
  count: number;
  examples: string[];
}

export interface AffixProfile {
  prefixes: AffixUse[];
  suffixes: AffixUse[];
  totalWords: number;
  /** Words with at least one affix claimed. */
  segmentedWords: number;
  /** Words left whole as opaque. */
  opaqueWords: number;
}

/**
 * Which prefixes/suffixes a vocabulary actually uses, with examples —
 * e.g. how much negation (un-, dis-) or nominalizing (-ness, -tion)
 * a draft leans on. Counts describe the list; they grade nothing.
 */
export function affixProfile(words: readonly string[]): AffixProfile {
  const list = cleanWordList(words);
  const known = new Set(list);
  const tally = new Map<string, AffixUse>();
  let segmentedWords = 0;
  let opaqueWords = 0;
  for (const word of list) {
    const analysis = analyzeWithKnown(word, known);
    if (analysis.opaque) opaqueWords += 1;
    if (analysis.prefixes.length + analysis.suffixes.length > 0) {
      segmentedWords += 1;
    }
    for (const segment of [...analysis.prefixes, ...analysis.suffixes]) {
      if (segment.kind === "root") continue;
      if (segment.display.startsWith("(")) continue; // irregular marker
      const key = `${segment.kind}:${segment.display}`;
      const use = tally.get(key);
      if (use) {
        use.count += 1;
        if (use.examples.length < 3 && !use.examples.includes(word)) {
          use.examples.push(word);
        }
      } else {
        tally.set(key, {
          display: segment.display, kind: segment.kind,
          gloss: segment.gloss, count: 1, examples: [word],
        });
      }
    }
  }
  const byUse = (a: AffixUse, b: AffixUse) =>
    b.count - a.count || a.display.localeCompare(b.display);
  const uses = [...tally.values()];
  for (const use of uses) use.examples.sort();
  return {
    prefixes: uses.filter((u) => u.kind === "prefix").sort(byUse),
    suffixes: uses.filter((u) => u.kind === "suffix").sort(byUse),
    totalWords: list.length,
    segmentedWords,
    opaqueWords,
  };
}

// ---------------------------------------------------------------------------
// Candidate family forms (word-building)
// ---------------------------------------------------------------------------

export interface FamilyFormCandidate {
  form: string;
  /** Affix displays used, e.g. ["-less", "-ness"]. */
  affixes: string[];
  gloss: string;
  /**
   * True/false when the caller supplied knownWords; null when no
   * list was supplied. False means "not in that list", never
   * "not a word" — candidates are for the writer to judge by ear.
   */
  attested: boolean | null;
  note?: string;
}

export interface FamilyFormSuggestions {
  root: string;
  forms: FamilyFormCandidate[];
  note: string;
}

function doublesFinalConsonant(root: string): boolean {
  // Monosyllable-shaped CVC: stop→stopped, big→bigger. Multi-group
  // stems (visit) and w/x/y finals (snow, fix, play) do not double.
  if (!/[^aeiou][aeiou][^aeiouwxy]$/.test(root)) return false;
  return (root.match(/[aeiou]+/g)?.length ?? 0) === 1;
}

function consonantY(root: string): boolean {
  return /[^aeiou]y$/.test(root);
}

function pluralForm(root: string): string {
  if (/(?:s|x|z|ch|sh)$/.test(root)) return `${root}es`;
  if (consonantY(root)) return `${root.slice(0, -1)}ies`;
  return `${root}s`;
}
function pastForm(root: string): string {
  if (root.endsWith("e")) return `${root}d`;
  if (consonantY(root)) return `${root.slice(0, -1)}ied`;
  if (doublesFinalConsonant(root)) return `${root}${root.slice(-1)}ed`;
  return `${root}ed`;
}
function ingForm(root: string): string {
  if (root.endsWith("ie")) return `${root.slice(0, -2)}ying`;
  if (/[^aeiou]e$/.test(root) && !/(?:ee|ye|oe)$/.test(root)) {
    return `${root.slice(0, -1)}ing`;
  }
  if (doublesFinalConsonant(root)) return `${root}${root.slice(-1)}ing`;
  return `${root}ing`;
}
function comparativeForm(root: string, suffix: "er" | "est"): string {
  if (consonantY(root)) return `${root.slice(0, -1)}i${suffix}`;
  if (root.endsWith("e")) return `${root}${suffix === "er" ? "r" : "st"}`;
  if (doublesFinalConsonant(root)) return `${root}${root.slice(-1)}${suffix}`;
  return `${root}${suffix}`;
}
function lyForm(root: string): string {
  if (root === "full") return "fully";
  if (root === "true") return "truly";
  if (consonantY(root)) return `${root.slice(0, -1)}ily`;
  if (/[^aeiou]le$/.test(root)) return `${root.slice(0, -1)}y`;
  if (root.endsWith("ic")) return `${root}ally`;
  return `${root}ly`;
}
function nessForm(root: string): string {
  return consonantY(root) ? `${root.slice(0, -1)}iness` : `${root}ness`;
}
function ableForm(root: string): string {
  if (consonantY(root)) return `${root.slice(0, -1)}iable`;
  if (/(?:ce|ge|ee)$/.test(root)) return `${root}able`;
  if (root.endsWith("e")) return `${root.slice(0, -1)}able`;
  return `${root}able`;
}
function mentForm(root: string): string {
  if (root === "judge") return "judgment";
  if (root === "argue") return "argument";
  return `${root}ment`;
}
function ityForm(root: string): string {
  if (root.endsWith("ble")) return `${root.slice(0, -3)}bility`;
  if (root.endsWith("e")) return `${root.slice(0, -1)}ity`;
  return `${root}ity`;
}
function ifyForm(root: string): string {
  if (consonantY(root)) return `${root.slice(0, -1)}ify`;
  if (root.endsWith("e")) return `${root.slice(0, -1)}ify`;
  return `${root}ify`;
}

/**
 * Candidate forms built on a stem, with standard spelling adjustments
 * (stop→stopped, happy→happiness, make→making). These are building
 * blocks to judge by ear, not a dictionary: every form is labeled
 * attested only against a caller-supplied list, and a form's absence
 * from that list says nothing about whether it is a word.
 */
export function suggestFamilyForms(
  input: string,
  options: MorphologyOptions & { limit?: number } = {},
): FamilyFormSuggestions {
  const root = analyzeWordMorphology(input, options).root;
  const note =
    "Candidate forms built by the usual spelling patterns, for the writer to judge by ear. " +
    "Attested means only “present in the supplied list”; absence from a list never means a form is not a word.";
  if (!root || !/^[a-z]+$/.test(root)) return { root, forms: [], note };
  const known =
    options.knownWords === undefined ? null : knownSet(options);
  const candidates: Omit<FamilyFormCandidate, "attested">[] = [
    { form: pluralForm(root), affixes: ["-s"], gloss: "plural or third-person form" },
    { form: pastForm(root), affixes: ["-ed"], gloss: "past form" },
    { form: ingForm(root), affixes: ["-ing"], gloss: "ongoing action or noun-like form" },
    { form: comparativeForm(root, "er"), affixes: ["-er"], gloss: "more; or a person or thing that does", note: ER_AMBIGUITY },
    { form: comparativeForm(root, "est"), affixes: ["-est"], gloss: "most" },
    { form: lyForm(root), affixes: ["-ly"], gloss: "in a … way" },
    { form: nessForm(root), affixes: ["-ness"], gloss: "the quality or state of being" },
    { form: `${consonantY(root) ? `${root.slice(0, -1)}i` : root}ful`, affixes: ["-ful"], gloss: "full of, having" },
    { form: `${root}less`, affixes: ["-less"], gloss: "without, lacking" },
    { form: `${root}lessness`, affixes: ["-less", "-ness"], gloss: "the state of being without" },
    { form: ableForm(root), affixes: ["-able"], gloss: "able to be, fit to be" },
    { form: `un${ableForm(root)}`, affixes: ["un-", "-able"], gloss: "not able to be" },
    { form: mentForm(root), affixes: ["-ment"], gloss: "the act, result, or means of",
      ...(root === "judge" ? { note: "Also spelled judgement in some varieties." } : {}) },
    { form: ityForm(root), affixes: ["-ity"], gloss: "the quality or state of being" },
    { form: `${root}ist`, affixes: ["-ist"], gloss: "a person who does or believes" },
    { form: `${root}ism`, affixes: ["-ism"], gloss: "a belief, practice, or quality" },
    { form: `${root}hood`, affixes: ["-hood"], gloss: "a state, condition, or community" },
    { form: `${root}ship`, affixes: ["-ship"], gloss: "a state, role, or relationship" },
    { form: `${root}dom`, affixes: ["-dom"], gloss: "a state, realm, or condition" },
    { form: `${root}ish`, affixes: ["-ish"], gloss: "somewhat, like" },
    { form: `${root}like`, affixes: ["-like"], gloss: "resembling, in the manner of" },
    { form: root.endsWith("e") ? `${root}n` : `${root}en`, affixes: ["-en"], gloss: "to make or become" },
    { form: ifyForm(root), affixes: ["-ify"], gloss: "to make or become" },
    { form: `${root.endsWith("e") ? root.slice(0, -1) : root}ize`, affixes: ["-ize"],
      gloss: "to make, become, or treat as",
      note: "Also spelled with -ise in some varieties; neither spelling is treated as more correct." },
    { form: `un${root}`, affixes: ["un-"], gloss: "not, the opposite of; reversing" },
    { form: `re${root}`, affixes: ["re-"], gloss: "again, back" },
    { form: `dis${root}`, affixes: ["dis-"], gloss: "apart, away, not" },
    { form: `mis${root}`, affixes: ["mis-"], gloss: "wrongly, badly" },
    { form: `pre${root}`, affixes: ["pre-"], gloss: "before" },
    { form: `post${root}`, affixes: ["post-"], gloss: "after" },
    { form: `over${root}`, affixes: ["over-"], gloss: "above, too much" },
    { form: `under${root}`, affixes: ["under-"], gloss: "below, not enough" },
    { form: `out${root}`, affixes: ["out-"], gloss: "out, beyond, more than" },
    { form: `non${root}`, affixes: ["non-"], gloss: "not, without" },
    { form: `anti${root}`, affixes: ["anti-"], gloss: "against, opposing" },
    { form: `co${root}`, affixes: ["co-"], gloss: "together, jointly",
      note: "Often written with a hyphen (co-…) depending on the word and variety." },
  ];
  const seen = new Set<string>([root]);
  const forms: FamilyFormCandidate[] = [];
  for (const candidate of candidates) {
    if (seen.has(candidate.form)) continue;
    seen.add(candidate.form);
    forms.push({
      ...candidate,
      attested: known === null ? null : known.has(candidate.form),
    });
  }
  if (known !== null) {
    // Stable sort: attested forms first, pattern order within each tier.
    forms.sort((a, b) => Number(b.attested) - Number(a.attested));
  }
  return { root, forms: forms.slice(0, clampLimit(options.limit, 40)), note };
}
