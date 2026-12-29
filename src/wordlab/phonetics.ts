// VersoPad phonetics (lane G4) — original TypeScript mirror of the
// rhyme semantics the native C++ core implements (native/cpp/
// analysis.cpp classifyPair / tailStart / rhymeKindScore /
// rhymeKindAllowed, contract v2; see CONTEXT.md "M1 strictness
// semantics"). The native engine owns dictionary-wide search and
// end-word grouping; this module exists so TS-side features that the
// contract does not carry — internal (mid-line) rhyme families,
// slang-seed pronunciations, candidate re-ranking — classify pairs
// with exactly the same rules instead of inventing a second dialect.
//
// Honesty: a pronunciation is only ever what a caller supplied
// (dictionary, slang seed, or user override). Unknown words parse to
// null and classify as "none" against everything; nothing here
// guesses a pronunciation from spelling.

import type { RhymeCandidate, RhymeKind } from "../contract";

export const ARPABET_VOWELS: ReadonlySet<string> = new Set([
  "AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER", "EY", "IH", "IY",
  "OW", "OY", "UH", "UW",
]);

export const ARPABET_CONSONANTS: ReadonlySet<string> = new Set([
  "B", "CH", "D", "DH", "F", "G", "HH", "JH", "K", "L", "M", "N",
  "NG", "P", "R", "S", "SH", "T", "TH", "V", "W", "Y", "Z", "ZH",
]);

/** Same robustness cap as the native parser (kMaxPhonemesPerPron). */
export const MAX_PHONEMES_PER_PRONUNCIATION = 64;

export interface Phoneme {
  /** Base ARPABET symbol, uppercase, no stress digit. */
  base: string;
  /** 0/1/2 on vowels; always 0 on consonants. */
  stress: 0 | 1 | 2;
  isVowel: boolean;
}

export interface Pronunciation {
  phonemes: Phoneme[];
  syllables: number;
  /** One digit per vowel, e.g. "010". */
  stress: string;
  /** Index of the rhyme-tail start (last primary vowel, else last vowel). */
  tailStart: number;
  /** Base phonemes from tailStart to the end, space-joined. */
  tail: string;
  /** Vowels inside the tail; >1 makes an identical tail multisyllabic. */
  tailVowels: number;
}

/**
 * Parse an ARPABET pronunciation string ("K AE1 T") with the native
 * parser's rules: case-insensitive, stress digit 0/1/2 allowed on
 * vowels only (absent = 0), at least one vowel required, at most
 * MAX_PHONEMES_PER_PRONUNCIATION phonemes. Returns null when invalid
 * — never a partial or guessed pronunciation.
 */
export function parsePronunciation(text: string): Pronunciation | null {
  const tokens = text.trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0 || tokens.length > MAX_PHONEMES_PER_PRONUNCIATION) {
    return null;
  }
  const phonemes: Phoneme[] = [];
  let hasVowel = false;
  for (const token of tokens) {
    const match = /^([A-Z]{1,2})([012])?$/.exec(token);
    if (!match) return null;
    const base = match[1];
    const digit = match[2];
    const isVowel = ARPABET_VOWELS.has(base);
    if (!isVowel && !ARPABET_CONSONANTS.has(base)) return null;
    if (!isVowel && digit !== undefined) return null;
    if (isVowel) hasVowel = true;
    phonemes.push({
      base,
      stress: (digit === undefined ? 0 : Number(digit)) as 0 | 1 | 2,
      isVowel,
    });
  }
  if (!hasVowel) return null;
  return buildPronunciation(phonemes);
}

function buildPronunciation(phonemes: Phoneme[]): Pronunciation {
  let syllables = 0;
  let stress = "";
  let lastVowel = 0;
  let lastPrimary = -1;
  phonemes.forEach((phoneme, i) => {
    if (!phoneme.isVowel) return;
    syllables += 1;
    stress += String(phoneme.stress);
    lastVowel = i;
    if (phoneme.stress === 1) lastPrimary = i;
  });
  const tailStart = lastPrimary >= 0 ? lastPrimary : lastVowel;
  const tailPhonemes = phonemes.slice(tailStart);
  return {
    phonemes,
    syllables,
    stress,
    tailStart,
    tail: tailPhonemes.map((p) => p.base).join(" "),
    tailVowels: tailPhonemes.filter((p) => p.isVowel).length,
  };
}

/** Canonical "K AE1 T" rendering (stress digit on every vowel). */
export function formatPronunciation(pron: Pronunciation): string {
  return pron.phonemes
    .map((p) => (p.isVowel ? `${p.base}${p.stress}` : p.base))
    .join(" ");
}

/**
 * Classify a pronunciation pair exactly as the native core does:
 * identical rhyme tails (stress ignored) are perfect, or
 * multisyllabic when the tail spans more than one vowel; otherwise
 * the tail-start vowels must match, and a matching final consonant
 * (or both words ending in a vowel) makes it slant, else assonance.
 */
export function classifyRhymePair(a: Pronunciation, b: Pronunciation): RhymeKind {
  const aTail = a.phonemes.slice(a.tailStart);
  const bTail = b.phonemes.slice(b.tailStart);
  if (
    aTail.length === bTail.length &&
    aTail.every((phoneme, i) => phoneme.base === bTail[i].base)
  ) {
    return a.tailVowels > 1 ? "multisyllabic" : "perfect";
  }
  if (a.phonemes[a.tailStart].base !== b.phonemes[b.tailStart].base) {
    return "none";
  }
  const aFinal = a.phonemes[a.phonemes.length - 1];
  const bFinal = b.phonemes[b.phonemes.length - 1];
  if (
    (aFinal.isVowel && bFinal.isVowel) ||
    (!aFinal.isVowel && !bFinal.isVowel && aFinal.base === bFinal.base)
  ) {
    return "slant";
  }
  return "assonance";
}

/** Ordering rank: multisyllabic > perfect > slant > assonance > none. */
export function rhymeKindRank(kind: RhymeKind): number {
  switch (kind) {
    case "multisyllabic":
      return 4;
    case "perfect":
      return 3;
    case "slant":
      return 2;
    case "assonance":
      return 1;
    case "none":
      return 0;
  }
}

/** Contract scores: perfect/multisyllabic 1, slant 0.75, assonance 0.55. */
export function rhymeKindScore(kind: RhymeKind): number {
  switch (kind) {
    case "perfect":
    case "multisyllabic":
      return 1;
    case "slant":
      return 0.75;
    case "assonance":
      return 0.55;
    case "none":
      return 0;
  }
}

/** Clamp strictness to [0,1]; NaN counts as the 0.7 default (native rule). */
export function sanitizeStrictness(strictness: number): number {
  if (Number.isNaN(strictness)) return 0.7;
  return Math.min(1, Math.max(0, strictness));
}

/**
 * Strictness gating, identical to the native core: >= 0.85 admits
 * perfect/multisyllabic only, >= 0.5 adds slant, below 0.5 adds
 * assonance. Tightening can only remove kinds, never invent them.
 */
export function rhymeKindAllowed(kind: RhymeKind, strictness: number): boolean {
  const s = sanitizeStrictness(strictness);
  switch (kind) {
    case "perfect":
    case "multisyllabic":
      return true;
    case "slant":
      return s < 0.85;
    case "assonance":
      return s < 0.5;
    case "none":
      return false;
  }
}

/**
 * How many tail phonemes two pronunciations share, counted from the
 * tail start and from the word end, whichever run is longer. This is
 * the within-kind strength signal: a slant pair sharing AY T beats
 * one sharing only AY. Since lane J1 the native candidate sort
 * carries it too (kind rank, then shared tail, then syllable
 * closeness, then alphabetical; max over pronunciation pairs
 * achieving the best kind), mirroring this function exactly.
 */
export function sharedTailPhonemes(a: Pronunciation, b: Pronunciation): number {
  const aTail = a.phonemes.slice(a.tailStart);
  const bTail = b.phonemes.slice(b.tailStart);
  let fromStart = 0;
  while (
    fromStart < aTail.length &&
    fromStart < bTail.length &&
    aTail[fromStart].base === bTail[fromStart].base
  ) {
    fromStart += 1;
  }
  let fromEnd = 0;
  while (
    fromEnd < aTail.length &&
    fromEnd < bTail.length &&
    aTail[aTail.length - 1 - fromEnd].base ===
      bTail[bTail.length - 1 - fromEnd].base
  ) {
    fromEnd += 1;
  }
  return Math.max(fromStart, fromEnd);
}

/**
 * Deterministic strength ordering for a classified pair: kind rank
 * first, then shared tail phonemes, then stress-pattern identity.
 * Returns a comparable tuple packed into one number (higher =
 * stronger). Kind dominates by construction, so a slant can never
 * outrank a perfect rhyme no matter how much tail it shares. The
 * 15 cap and stress term are this packed TS ordering's own (used
 * for internal-rhyme families); the native candidate sort compares
 * the uncapped shared count and then syllable closeness, with no
 * stress term (lane J1).
 */
export function rhymePairStrength(a: Pronunciation, b: Pronunciation): number {
  const kind = classifyRhymePair(a, b);
  if (kind === "none") return 0;
  const shared = Math.min(sharedTailPhonemes(a, b), 15);
  const stressMatch = a.stress === b.stress ? 1 : 0;
  return rhymeKindRank(kind) * 100 + shared * 2 + stressMatch;
}

/**
 * Re-rank native rhyme candidates for display. Since lane J1 the
 * native sort already orders by kind rank (multisyllabic > perfect
 * > slant > assonance), then shared-tail strength, then syllable
 * closeness, then alphabetical, so on current native output this
 * stable re-rank is the identity. It stays as a safety net for
 * candidate lists from any other source (older native builds,
 * merged lists): stronger kinds first, incoming order preserved
 * exactly within a kind, so native tail-strength ordering is never
 * disturbed. It cannot recover candidates the native limit already
 * truncated; it only orders what was returned.
 */
export function rankRhymeCandidates(
  candidates: readonly RhymeCandidate[],
): RhymeCandidate[] {
  return candidates
    .map((candidate, index) => ({ candidate, index }))
    .sort(
      (a, b) =>
        rhymeKindRank(b.candidate.kind) - rhymeKindRank(a.candidate.kind) ||
        b.candidate.score - a.candidate.score ||
        a.index - b.index,
    )
    .map(({ candidate }) => candidate);
}

/**
 * Phonetic onset of a pronunciation: consonant cluster before the
 * first vowel, or the first vowel itself for vowel-initial words.
 * Feeds alliteration grouping with real phonetics instead of
 * spelling ("knight" onsets N, not "kn").
 */
export function pronunciationOnset(pron: Pronunciation): string {
  const onset: string[] = [];
  for (const phoneme of pron.phonemes) {
    if (phoneme.isVowel) {
      if (onset.length === 0) onset.push(phoneme.base);
      break;
    }
    onset.push(phoneme.base);
  }
  return onset.join(" ");
}
