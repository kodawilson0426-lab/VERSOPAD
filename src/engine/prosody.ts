// English prosody basics (M11 engine v1, plan §4.3 E-L1/E-L2/E-L3/E-L9).
//
// Original code over standard facts: feet, line lengths, form shapes,
// scheme letters, and figure detection. Honesty rules: syllable counts
// from spelling are heuristics and are labeled estimated wherever they
// surface; stress is never invented from spelling — meter identification
// needs a stress pattern from dictionary or writer override. Varieties
// of English are systems described respectfully, never errors (E-L1).

import { ORIGINAL_PROVENANCE, type Provenance } from "./types";

// ------------------------------------------------------------------- feet

export interface Foot {
  id: string;
  name: string;
  /** Stress digits, 0 weak / 1 strong. */
  pattern: string;
  /** Scansion marks, ˘ weak / ´ strong. */
  marks: string;
  description: string;
  provenance: Provenance;
}

function foot(id: string, name: string, pattern: string, description: string): Foot {
  return {
    id,
    name,
    pattern,
    marks: [...pattern].map((d) => (d === "0" ? "˘" : "´")).join(" "),
    description,
    provenance: ORIGINAL_PROVENANCE,
  };
}

export const FEET: readonly Foot[] = [
  foot("iamb", "iamb", "01", "Weak–strong; the rising foot of much English verse and speech rhythm."),
  foot("trochee", "trochee", "10", "Strong–weak; a falling foot, common in song and chant."),
  foot("anapest", "anapest", "001", "Two weak syllables into a strong one; a galloping triple rhythm."),
  foot("dactyl", "dactyl", "100", "Strong followed by two weak; the falling triple of classical epic in English dress."),
  foot("spondee", "spondee", "11", "Two strong syllables; weight and emphasis, often a substitution."),
  foot("pyrrhic", "pyrrhic", "00", "Two weak syllables; lightness, usually paired with a spondee nearby."),
  foot("amphibrach", "amphibrach", "010", "Weak–strong–weak; a rocking triple foot."),
];

const FOOT_ADJECTIVES: Readonly<Record<string, string>> = {
  iamb: "iambic",
  trochee: "trochaic",
  anapest: "anapestic",
  dactyl: "dactylic",
  amphibrach: "amphibrachic",
};

export const LINE_LENGTH_NAMES: Readonly<Record<number, string>> = {
  1: "monometer",
  2: "dimeter",
  3: "trimeter",
  4: "tetrameter",
  5: "pentameter",
  6: "hexameter",
  7: "heptameter",
  8: "octameter",
};

export interface MeterCandidate {
  footId: string;
  footName: string;
  feetPerLine: number;
  lineLengthName: string;
  /** 0..1 share of syllables matching the foot pattern. Descriptive
   * fit against that tradition, not a quality grade. */
  fit: number;
  label: string;
}

/**
 * Identify candidate meters for a stress pattern ("0101010101").
 * Returns candidates sorted by fit; a low best fit means no regular
 * foot dominates, which is itself the honest description (free verse,
 * sprung rhythm, and rap flow are not failed iambics).
 */
export function identifyMeter(stressPattern: string): MeterCandidate[] {
  const digits = [...stressPattern].filter((c) => c === "0" || c === "1" || c === "2")
    .map((c) => (c === "0" ? "0" : "1"));
  if (digits.length < 2) return [];
  const candidates: MeterCandidate[] = [];
  for (const f of FEET) {
    if (f.id === "spondee" || f.id === "pyrrhic") continue; // substitutions, not line meters
    let matches = 0;
    for (let i = 0; i < digits.length; i++) {
      if (digits[i] === f.pattern[i % f.pattern.length]) matches++;
    }
    const fit = matches / digits.length;
    const feetPerLine = Math.round(digits.length / f.pattern.length);
    const lengthName = LINE_LENGTH_NAMES[feetPerLine] ?? `${feetPerLine}-foot`;
    candidates.push({
      footId: f.id,
      footName: f.name,
      feetPerLine,
      lineLengthName: lengthName,
      fit,
      label: `${FOOT_ADJECTIVES[f.id] ?? f.name} ${lengthName}`,
    });
  }
  return candidates.sort((a, b) => b.fit - a.fit);
}

/** Scansion marks for a stress pattern: "0101" → "˘ ´ ˘ ´". */
export function scansionMarks(stressPattern: string): string {
  return [...stressPattern]
    .filter((c) => c === "0" || c === "1" || c === "2")
    .map((c) => (c === "0" ? "˘" : "´"))
    .join(" ");
}

// -------------------------------------------------------------- syllables

/**
 * Spelling-based syllable estimate. This is a heuristic: it will miss
 * on names, dialect forms, and silent-letter words, so every consumer
 * must label results estimated. Dictionary counts (CMUdict) supersede it.
 */
export function estimateSyllables(word: string): number {
  const cleaned = word.toLowerCase().replace(/[^a-z']/g, "");
  if (cleaned.length === 0) return 0;
  const letters = cleaned.replace(/'/g, "");
  if (letters.length <= 3) return 1;
  let count = 0;
  let prevVowel = false;
  for (const ch of letters) {
    const isVowel = "aeiouy".includes(ch);
    if (isVowel && !prevVowel) count++;
    prevVowel = isVowel;
  }
  // Silent final -e (but not -le after consonant: "table", "little").
  if (letters.endsWith("e") && !letters.endsWith("le")) count--;
  if (letters.endsWith("ed") && !/[td]ed$/.test(letters)) count--;
  if (letters.endsWith("es") && !/(s|x|z|ch|sh)es$/.test(letters)) count--;
  return Math.max(1, count);
}

export function wordsOf(line: string): string[] {
  return line.match(/[A-Za-zÀ-ÖØ-öø-ÿ']+/g) ?? [];
}

export interface LineProsody {
  line: string;
  words: string[];
  /** Estimated from spelling unless a dictionary count was supplied. */
  syllables: number;
  estimated: true;
  endWord: string | null;
}

export function analyzeLineProsody(line: string): LineProsody {
  const words = wordsOf(line);
  return {
    line,
    words,
    syllables: words.reduce((sum, w) => sum + estimateSyllables(w), 0),
    estimated: true,
    endWord: words.length > 0 ? words[words.length - 1].toLowerCase() : null,
  };
}

// ------------------------------------------------------------ rhyme scheme

/**
 * Scheme letters from rhyme keys: same key, same letter; a key seen
 * once still gets its letter (ABCB shows the unmatched lines plainly).
 */
export function schemeFromKeys(rhymeKeys: readonly string[]): string {
  const assigned = new Map<string, string>();
  let next = 0;
  return rhymeKeys
    .map((key) => {
      const normalized = key.trim().toLowerCase();
      if (normalized === "") return "–";
      let letter = assigned.get(normalized);
      if (!letter) {
        letter = String.fromCharCode(65 + (next % 26));
        next++;
        assigned.set(normalized, letter);
      }
      return letter;
    })
    .join("");
}

/**
 * Crude spelling rhyme key for an end word (last vowel group onward).
 * Estimated by construction; the phonetic analyzer's keys supersede it.
 */
export function spellingRhymeKey(word: string): string {
  const cleaned = word.toLowerCase().replace(/[^a-z]/g, "");
  if (cleaned.length === 0) return "";
  const match = /[aeiouy]+[^aeiouy]*$/.exec(cleaned);
  return match ? match[0] : cleaned;
}

export function schemeFromLines(lines: readonly string[]): {
  scheme: string;
  estimated: true;
} {
  const keys = lines.map((line) => {
    const words = wordsOf(line);
    return words.length > 0 ? spellingRhymeKey(words[words.length - 1]) : "";
  });
  return { scheme: schemeFromKeys(keys), estimated: true };
}

// ------------------------------------------------------------------- forms

export interface VerseForm {
  id: string;
  name: string;
  tradition: string;
  era: string;
  /** Expected syllables per line, when the form counts them. */
  lineSyllables?: readonly number[];
  /** Expected rhyme scheme, when the form has one. */
  scheme?: string;
  lineCount?: number;
  description: string;
  provenance: Provenance;
}

function form(partial: Omit<VerseForm, "provenance">): VerseForm {
  return { ...partial, provenance: ORIGINAL_PROVENANCE };
}

export const VERSE_FORMS: readonly VerseForm[] = [
  form({ id: "haiku", name: "Haiku (English 5–7–5 practice)", tradition: "Japanese haiku, English-language practice", era: "17th century to present", lineSyllables: [5, 7, 5], lineCount: 3, description: "Three lines; English practice often counts 5–7–5 syllables, while Japanese practice counts sound units (morae) — related, not identical." }),
  form({ id: "tanka", name: "Tanka (5–7–5–7–7)", tradition: "Japanese tanka practice", era: "classical to present", lineSyllables: [5, 7, 5, 7, 7], lineCount: 5, description: "Five lines extending the haiku shape with a two-line response." }),
  form({ id: "sonnet-shakespearean", name: "Shakespearean sonnet", tradition: "English sonnet practice", era: "16th–17th century to present", scheme: "ABABCDCDEFEFGG", lineCount: 14, description: "Three quatrains and a closing couplet, commonly iambic pentameter." }),
  form({ id: "sonnet-petrarchan", name: "Petrarchan sonnet", tradition: "Italian sonnet practice", era: "14th century to present", scheme: "ABBAABBACDCDCD", lineCount: 14, description: "Octave and sestet with a turn (volta) between them." }),
  form({ id: "ballad-meter", name: "Ballad / common meter", tradition: "English ballad and hymn practice", era: "centuries of practice", lineSyllables: [8, 6, 8, 6], scheme: "ABCB", lineCount: 4, description: "Alternating longer and shorter lines; the second and fourth lines commonly rhyme." }),
  form({ id: "limerick", name: "Limerick", tradition: "English comic verse practice", era: "18th century to present", scheme: "AABBA", lineCount: 5, description: "Five lines, anapestic bounce, long-long-short-short-long." }),
  form({ id: "villanelle", name: "Villanelle", tradition: "French fixed-form practice", era: "19th century form, older roots", scheme: "A1BA2ABA1ABA2ABA1ABA2ABA1A2", lineCount: 19, description: "Five tercets and a quatrain built on two refrains and two rhymes." }),
  form({ id: "ghazal", name: "Ghazal", tradition: "Arabic / Persian / Urdu ghazal practice", era: "centuries of practice", description: "Couplets linked by rhyme (qafia) plus a repeated refrain word or phrase (radif); each couplet can stand alone." }),
  form({ id: "blues-stanza", name: "Blues stanza (AAB)", tradition: "blues practice", era: "early 20th century to present", scheme: "AAB", lineCount: 3, description: "A line, its restatement, and an answering line, over the 12-bar cycle." }),
  form({ id: "couplet", name: "Rhyming couplets (AABB)", tradition: "English couplet practice, many eras", era: "centuries of practice", scheme: "AABB", description: "Pairs of rhyming lines; Augustan heroic couplets and old-school rap couplets share this skeleton." }),
  form({ id: "free-verse", name: "Free verse", tradition: "modernist and after; older cadence practices too", era: "19th century to present", description: "Line and cadence chosen without a fixed meter or scheme; described by its own patterns, not as a missing form." }),
];

export function getVerseForm(id: string): VerseForm | null {
  return VERSE_FORMS.find((f) => f.id === id) ?? null;
}

// ----------------------------------------------------------------- figures

export interface FigureHit {
  figure: "anaphora" | "epistrophe" | "alliteration";
  /** 0-based line indexes involved. */
  lines: number[];
  text: string;
}

/** Repeated line openings (anaphora), a rhetoric/slam/sermon staple. */
export function detectAnaphora(lines: readonly string[], words = 1): FigureHit[] {
  const groups = new Map<string, number[]>();
  lines.forEach((line, i) => {
    const opening = wordsOf(line).slice(0, words).join(" ").toLowerCase();
    if (opening === "") return;
    const group = groups.get(opening) ?? [];
    group.push(i);
    groups.set(opening, group);
  });
  return [...groups.entries()]
    .filter(([, idx]) => idx.length >= 2)
    .map(([text, idx]) => ({ figure: "anaphora" as const, lines: idx, text }));
}

/** Repeated line endings (epistrophe). */
export function detectEpistrophe(lines: readonly string[], words = 1): FigureHit[] {
  const groups = new Map<string, number[]>();
  lines.forEach((line, i) => {
    const all = wordsOf(line);
    const ending = all.slice(-words).join(" ").toLowerCase();
    if (ending === "") return;
    const group = groups.get(ending) ?? [];
    group.push(i);
    groups.set(ending, group);
  });
  return [...groups.entries()]
    .filter(([, idx]) => idx.length >= 2)
    .map(([text, idx]) => ({ figure: "epistrophe" as const, lines: idx, text }));
}

/** Lines where 3+ content words share an opening sound letter. */
export function detectAlliteration(lines: readonly string[]): FigureHit[] {
  const hits: FigureHit[] = [];
  lines.forEach((line, i) => {
    const counts = new Map<string, number>();
    for (const word of wordsOf(line)) {
      const initial = word[0].toLowerCase();
      counts.set(initial, (counts.get(initial) ?? 0) + 1);
    }
    for (const [letter, count] of counts) {
      if (count >= 3) {
        hits.push({ figure: "alliteration", lines: [i], text: letter });
      }
    }
  });
  return hits;
}
