// VersoPad slang pronunciation seed (lane G4) — hand-authored by us,
// original content, no external dataset. CMUdict (the bundled
// pronunciation dictionary) has no entry for much of the vocabulary
// rap writing actually uses — "finna", "bruh", "shawty", dropped-g
// verb forms like "flexin" — so those words were unknown to rhyme
// search and flagged estimated in analysis unless the writer taught
// each one by hand. This seed closes that gap.
//
// Rules:
// - Every entry is a single token (letters, internal apostrophes
//   only) because analysis tokens are [A-Za-z'] runs; hyphenated
//   forms are unreachable and deliberately excluded.
// - Entries were checked against the bundled cmudict.tsv: with one
//   documented exception ("ong", whose dictionary pronunciation is
//   a surname, not the slang "on god"), the seed only adds words
//   the dictionary lacks. A test pins this so the seed cannot
//   silently shadow dictionary pronunciations.
// - Ambiguous spellings whose pronunciation is genuinely unsettled
//   (letter abbreviations like "fr"/"ep") are excluded rather than
//   guessed; the writer's own override is the right source there.
// - The seed is a floor, never a ceiling: user overrides always win
//   (mergePronunciationOverrides), and deleting a user override for
//   a seed word returns to the seed pronunciation, which the UI
//   states plainly.

import type { PronunciationOverrides } from "../contract";
import { parsePronunciation, pronunciationOnset } from "./phonetics";

export interface SlangEntry {
  word: string;
  /** ARPABET with stress digits, e.g. "F IH1 N AH0". */
  phonemes: string;
  /** Short gloss shown when the seed pronunciation is surfaced. */
  gloss: string;
}

const ENTRIES: readonly SlangEntry[] = [
  // --- reductions / contractions of speech ---
  { word: "finna", phonemes: "F IH1 N AH0", gloss: "fixing to" },
  { word: "imma", phonemes: "AY1 M AH0", gloss: "I'm going to / I'm a" },
  { word: "tryna", phonemes: "T R AY1 N AH0", gloss: "trying to" },
  { word: "boutta", phonemes: "B AW1 T AH0", gloss: "about to" },
  { word: "shoulda", phonemes: "SH UH1 D AH0", gloss: "should have" },
  { word: "coulda", phonemes: "K UH1 D AH0", gloss: "could have" },
  { word: "woulda", phonemes: "W UH1 D AH0", gloss: "would have" },
  { word: "whatchu", phonemes: "W AH1 CH UW0", gloss: "what you / what do you" },
  { word: "yall", phonemes: "Y AO1 L", gloss: "you all (no apostrophe)" },
  { word: "cuz", phonemes: "K AH1 Z", gloss: "because / cousin" },
  { word: "holup", phonemes: "HH OW1 L AH0 P", gloss: "hold up" },
  { word: "wassup", phonemes: "W AH0 S AH1 P", gloss: "what's up" },
  { word: "fasho", phonemes: "F AH0 SH OW1", gloss: "for sure" },
  { word: "fosho", phonemes: "F AH0 SH OW1", gloss: "for sure" },
  { word: "shonuff", phonemes: "SH OW1 N AH1 F", gloss: "sure enough" },
  { word: "ayy", phonemes: "EY1", gloss: "hey (ad-lib)" },
  { word: "yeet", phonemes: "Y IY1 T", gloss: "throw / exclamation" },
  { word: "ong", phonemes: "AA1 N G AA1 D", gloss: "on god (slang sense; dictionary has the surname)" },
  { word: "nocap", phonemes: "N OW1 K AE2 P", gloss: "no lie" },

  // --- people / address ---
  { word: "bruh", phonemes: "B R AH1", gloss: "bro (exasperated address)" },
  { word: "fam", phonemes: "F AE1 M", gloss: "family / close friend" },
  { word: "homie", phonemes: "HH OW1 M IY0", gloss: "close friend" },
  { word: "homies", phonemes: "HH OW1 M IY0 Z", gloss: "close friends" },
  { word: "shawty", phonemes: "SH AO1 R T IY0", gloss: "shorty (address)" },
  { word: "baddie", phonemes: "B AE1 D IY0", gloss: "attractive, confident person" },
  { word: "brotha", phonemes: "B R AH1 DH AH0", gloss: "brother" },
  { word: "sista", phonemes: "S IH1 S T AH0", gloss: "sister" },
  { word: "hustla", phonemes: "HH AH1 S L AH0", gloss: "hustler" },
  { word: "thot", phonemes: "TH AA1 T", gloss: "promiscuous person (derogatory)" },
  { word: "opps", phonemes: "AA1 P S", gloss: "opponents / enemies" },
  { word: "cornball", phonemes: "K AO1 R N B AO2 L", gloss: "corny person" },
  { word: "noob", phonemes: "N UW1 B", gloss: "newcomer / beginner" },
  { word: "newb", phonemes: "N UW1 B", gloss: "newcomer / beginner" },
  { word: "tryhard", phonemes: "T R AY1 HH AA2 R D", gloss: "someone trying too hard" },

  // --- general slang ---
  { word: "bussin", phonemes: "B AH1 S IH0 N", gloss: "really good (food)" },
  { word: "rizz", phonemes: "R IH1 Z", gloss: "charisma / charm" },
  { word: "gyat", phonemes: "G Y AE1 T", gloss: "exclamation at someone's build" },
  { word: "gyatt", phonemes: "G Y AE1 T", gloss: "exclamation at someone's build" },
  { word: "lowkey", phonemes: "L OW1 K IY2", gloss: "quietly / somewhat" },
  { word: "highkey", phonemes: "HH AY1 K IY2", gloss: "openly / very much" },
  { word: "deadass", phonemes: "D EH1 D AE2 S", gloss: "seriously / for real" },
  { word: "swag", phonemes: "S W AE1 G", gloss: "style / confidence" },
  { word: "hella", phonemes: "HH EH1 L AH0", gloss: "very / a lot of" },
  { word: "turnt", phonemes: "T ER1 N T", gloss: "hyped / intoxicated" },
  { word: "hyphy", phonemes: "HH AY1 F IY0", gloss: "hyper / rowdy (Bay Area)" },
  { word: "periodt", phonemes: "P IH1 R IY0 AH0 T", gloss: "period, end of discussion" },
  { word: "drippy", phonemes: "D R IH1 P IY0", gloss: "stylishly dressed" },
  { word: "amped", phonemes: "AE1 M P T", gloss: "hyped up" },
  { word: "goated", phonemes: "G OW1 T IH0 D", gloss: "greatest-of-all-time status" },
  { word: "frontin", phonemes: "F R AH1 N T IH0 N", gloss: "faking / putting on a front" },
  { word: "clapback", phonemes: "K L AE1 P B AE2 K", gloss: "sharp comeback" },
  { word: "dissed", phonemes: "D IH1 S T", gloss: "disrespected" },
  { word: "slayed", phonemes: "S L EY1 D", gloss: "performed excellently" },
  { word: "slapper", phonemes: "S L AE1 P ER0", gloss: "hard-hitting song" },
  { word: "shoutout", phonemes: "SH AW1 T AW2 T", gloss: "public credit / mention" },
  { word: "bigups", phonemes: "B IH1 G AH1 P S", gloss: "respect / credit" },
  { word: "glowup", phonemes: "G L OW1 AH2 P", gloss: "transformation for the better" },
  { word: "comeup", phonemes: "K AH1 M AH2 P", gloss: "rise / windfall" },
  { word: "pullup", phonemes: "P UH1 L AH2 P", gloss: "arrive / show up" },
  { word: "turnup", phonemes: "T ER1 N AH2 P", gloss: "party / get hyped" },
  { word: "runitup", phonemes: "R AH1 N IH0 T AH2 P", gloss: "run it up (money/score)" },
  { word: "sendoff", phonemes: "S EH1 N D AO2 F", gloss: "farewell" },
  { word: "reup", phonemes: "R IY1 AH2 P", gloss: "restock" },
  { word: "dripcheck", phonemes: "D R IH1 P CH EH2 K", gloss: "outfit check" },

  // --- money / street / cars ---
  { word: "guap", phonemes: "G W AA1 P", gloss: "money" },
  { word: "bandz", phonemes: "B AE1 N D Z", gloss: "thousands of dollars" },
  { word: "hunnid", phonemes: "HH AH1 N IH0 D", gloss: "hundred (dollars)" },
  { word: "hunnids", phonemes: "HH AH1 N IH0 D Z", gloss: "hundreds (dollars)" },
  { word: "benjis", phonemes: "B EH1 N JH IY0 Z", gloss: "hundred-dollar bills" },
  { word: "bando", phonemes: "B AE1 N D OW0", gloss: "abandoned house (trap spot)" },
  { word: "traphouse", phonemes: "T R AE1 P HH AW2 S", gloss: "drug-selling house" },
  { word: "hooptie", phonemes: "HH UW1 P T IY0", gloss: "beat-up car" },
  { word: "droptop", phonemes: "D R AA1 P T AA2 P", gloss: "convertible" },
  { word: "donk", phonemes: "D AA1 NG K", gloss: "lifted classic car on big rims" },
  { word: "glizzy", phonemes: "G L IH1 Z IY0", gloss: "Glock (slang)" },
  { word: "blicky", phonemes: "B L IH1 K IY0", gloss: "gun (slang)" },
  { word: "choppa", phonemes: "CH AA1 P AH0", gloss: "automatic rifle (slang)" },

  // --- music / writing craft ---
  { word: "adlib", phonemes: "AE1 D L IH2 B", gloss: "background vocal interjection" },
  { word: "adlibs", phonemes: "AE1 D L IH2 B Z", gloss: "background vocal interjections" },
  { word: "mixtape", phonemes: "M IH1 K S T EY2 P", gloss: "mixtape release" },
  { word: "outro", phonemes: "AW1 T R OW0", gloss: "closing section" },
  { word: "beatbox", phonemes: "B IY1 T B AA2 K S", gloss: "vocal percussion" },
  { word: "beatboxing", phonemes: "B IY1 T B AA2 K S IH0 NG", gloss: "vocal percussion" },
  { word: "djing", phonemes: "D IY1 JH EY0 IH0 NG", gloss: "DJ-ing" },
  { word: "emceeing", phonemes: "EH2 M S IY1 IH0 NG", gloss: "MC-ing / rapping" },
  { word: "freestyling", phonemes: "F R IY1 S T AY2 L IH0 NG", gloss: "improvised rapping" },
  { word: "cyphering", phonemes: "S AY1 F ER0 IH0 NG", gloss: "rapping in a cypher" },
  { word: "punchlines", phonemes: "P AH1 N CH L AY2 N Z", gloss: "punchlines" },
  { word: "wordplay", phonemes: "W ER1 D P L EY2", gloss: "wordplay" },
  { word: "simile", phonemes: "S IH1 M AH0 L IY2", gloss: "like/as comparison" },
  { word: "realness", phonemes: "R IY1 AH0 L N AH0 S", gloss: "authenticity" },
  { word: "cred", phonemes: "K R EH1 D", gloss: "credibility" },
  { word: "setlist", phonemes: "S EH1 T L IH2 S T", gloss: "performance set list" },
  { word: "tracklist", phonemes: "T R AE1 K L IH2 S T", gloss: "album track listing" },
  { word: "moshpit", phonemes: "M AA1 SH P IH2 T", gloss: "mosh pit" },
  { word: "soundcheck", phonemes: "S AW1 N D CH EH2 K", gloss: "pre-show sound check" },

  // --- dropped-g verb forms (-in for -ing), the rap default ---
  { word: "beefin", phonemes: "B IY1 F IH0 N", gloss: "beefing" },
  { word: "creepin", phonemes: "K R IY1 P IH0 N", gloss: "creeping" },
  { word: "schemin", phonemes: "S K IY1 M IH0 N", gloss: "scheming" },
  { word: "dreamin", phonemes: "D R IY1 M IH0 N", gloss: "dreaming" },
  { word: "chillin", phonemes: "CH IH1 L IH0 N", gloss: "chilling" },
  { word: "vibin", phonemes: "V AY1 B IH0 N", gloss: "vibing" },
  { word: "flexin", phonemes: "F L EH1 K S IH0 N", gloss: "flexing" },
  { word: "stuntin", phonemes: "S T AH1 N T IH0 N", gloss: "stunting" },
  { word: "flossin", phonemes: "F L AO1 S IH0 N", gloss: "flossing (showing off)" },
  { word: "bossin", phonemes: "B AO1 S IH0 N", gloss: "bossing" },
  { word: "mobbin", phonemes: "M AA1 B IH0 N", gloss: "mobbing / moving with the crew" },
  { word: "trappin", phonemes: "T R AE1 P IH0 N", gloss: "trapping" },
  { word: "cappin", phonemes: "K AE1 P IH0 N", gloss: "lying" },
  { word: "rappin", phonemes: "R AE1 P IH0 N", gloss: "rapping" },
  { word: "snappin", phonemes: "S N AE1 P IH0 N", gloss: "snapping / going hard" },
  { word: "dippin", phonemes: "D IH1 P IH0 N", gloss: "leaving quickly" },
  { word: "sippin", phonemes: "S IH1 P IH0 N", gloss: "sipping" },
  { word: "trippin", phonemes: "T R IH1 P IH0 N", gloss: "tripping / overreacting" },
  { word: "slippin", phonemes: "S L IH1 P IH0 N", gloss: "slipping" },
  { word: "whippin", phonemes: "W IH1 P IH0 N", gloss: "whipping (car / work)" },
  { word: "drippin", phonemes: "D R IH1 P IH0 N", gloss: "dripping (style)" },
  { word: "spittin", phonemes: "S P IH1 T IH0 N", gloss: "spitting (rapping)" },
  { word: "hittin", phonemes: "HH IH1 T IH0 N", gloss: "hitting" },
  { word: "gettin", phonemes: "G EH1 T IH0 N", gloss: "getting" },
  { word: "grindin", phonemes: "G R AY1 N D IH0 N", gloss: "grinding" },
  { word: "shinin", phonemes: "SH AY1 N IH0 N", gloss: "shining" },
  { word: "flyin", phonemes: "F L AY1 IH0 N", gloss: "flying" },
  { word: "dyin", phonemes: "D AY1 IH0 N", gloss: "dying" },
  { word: "cryin", phonemes: "K R AY1 IH0 N", gloss: "crying" },
  { word: "tryin", phonemes: "T R AY1 IH0 N", gloss: "trying" },
  { word: "lyin", phonemes: "L AY1 IH0 N", gloss: "lying" },
  { word: "ridin", phonemes: "R AY1 D IH0 N", gloss: "riding" },
  { word: "slidin", phonemes: "S L AY1 D IH0 N", gloss: "sliding" },
  { word: "hidin", phonemes: "HH AY1 D IH0 N", gloss: "hiding" },
  { word: "survivin", phonemes: "S ER0 V AY1 V IH0 N", gloss: "surviving" },
  { word: "arrivin", phonemes: "ER0 AY1 V IH0 N", gloss: "arriving" },
  { word: "hatin", phonemes: "HH EY1 T IH0 N", gloss: "hating" },
  { word: "waitin", phonemes: "W EY1 T IH0 N", gloss: "waiting" },
  { word: "prayin", phonemes: "P R EY1 IH0 N", gloss: "praying" },
  { word: "stayin", phonemes: "S T EY1 IH0 N", gloss: "staying" },
  { word: "playin", phonemes: "P L EY1 IH0 N", gloss: "playing" },
  { word: "sayin", phonemes: "S EY1 IH0 N", gloss: "saying" },
  { word: "doin", phonemes: "D UW1 IH0 N", gloss: "doing" },
  { word: "comin", phonemes: "K AH1 M IH0 N", gloss: "coming" },
  { word: "runnin", phonemes: "R AH1 N IH0 N", gloss: "running" },
  { word: "gunnin", phonemes: "G AH1 N IH0 N", gloss: "gunning" },
  { word: "stunnin", phonemes: "S T AH1 N IH0 N", gloss: "stunning" },
  { word: "winnin", phonemes: "W IH1 N IH0 N", gloss: "winning" },
  { word: "sinnin", phonemes: "S IH1 N IH0 N", gloss: "sinning" },
  { word: "spinnin", phonemes: "S P IH1 N IH0 N", gloss: "spinning" },
  { word: "grinnin", phonemes: "G R IH1 N IH0 N", gloss: "grinning" },
  { word: "thuggin", phonemes: "TH AH1 G IH0 N", gloss: "thugging" },
  { word: "huggin", phonemes: "HH AH1 G IH0 N", gloss: "hugging" },
  { word: "buggin", phonemes: "B AH1 G IH0 N", gloss: "bugging / acting crazy" },
  { word: "muggin", phonemes: "M AH1 G IH0 N", gloss: "mugging / mean-mugging" },
  { word: "juggin", phonemes: "JH AH1 G IH0 N", gloss: "jugging (robbing / hustling)" },
  { word: "pluggin", phonemes: "P L AH1 G IH0 N", gloss: "plugging" },
  { word: "callin", phonemes: "K AO1 L IH0 N", gloss: "calling" },
  { word: "walkin", phonemes: "W AO1 K IH0 N", gloss: "walking" },
  { word: "rockin", phonemes: "R AA1 K IH0 N", gloss: "rocking" },
  { word: "knockin", phonemes: "N AA1 K IH0 N", gloss: "knocking" },
  { word: "poppin", phonemes: "P AA1 P IH0 N", gloss: "popping" },
  { word: "droppin", phonemes: "D R AA1 P IH0 N", gloss: "dropping" },
  { word: "stoppin", phonemes: "S T AA1 P IH0 N", gloss: "stopping" },
  { word: "shoppin", phonemes: "SH AA1 P IH0 N", gloss: "shopping" },
  { word: "hoppin", phonemes: "HH AA1 P IH0 N", gloss: "hopping" },
];

export const SLANG_SEED: readonly SlangEntry[] = ENTRIES;

const BY_WORD = new Map(ENTRIES.map((entry) => [entry.word, entry]));

/** Seed entry for a normalized word, or undefined. */
export function slangEntry(word: string): SlangEntry | undefined {
  return BY_WORD.get(word.trim().toLowerCase());
}

export function isSlangSeedWord(word: string): boolean {
  return slangEntry(word) !== undefined;
}

/** Seed pronunciations as an overrides map (word -> ARPABET). */
export function slangSeedOverrides(): PronunciationOverrides {
  const out: PronunciationOverrides = {};
  for (const entry of ENTRIES) out[entry.word] = entry.phonemes;
  return out;
}

/**
 * Merge the slang seed under the writer's own overrides: the seed
 * fills gaps, a user override for the same word always wins. This
 * is the map to hand the native engine (rhyme search / analysis)
 * so seed words are known and can also appear as rhyme candidates.
 */
export function mergePronunciationOverrides(
  userOverrides: PronunciationOverrides,
): PronunciationOverrides {
  return { ...slangSeedOverrides(), ...userOverrides };
}

/**
 * Onsets for seed words, keyed by word — feeds alliteration
 * grouping. Values live in the same orthographic onset space as
 * wordOnset (modes.ts) so seed and non-seed words group together:
 * the phonetic cluster is mapped to its usual spelling ("cuz"
 * onsets "k" like "king", not "c"; "whatchu" onsets "w", not
 * "wh"), and vowel-initial words onset as their first letter.
 * Without this, spelling alone would file "cuz" under C and
 * "cyphering" under C instead of their actual sounds.
 */
const ONSET_SPELLING: Record<string, string> = {
  B: "b", CH: "ch", D: "d", DH: "th", F: "f", G: "g", HH: "h",
  JH: "j", K: "k", L: "l", M: "m", N: "n", NG: "ng", P: "p",
  R: "r", S: "s", SH: "sh", T: "t", TH: "th", V: "v", W: "w",
  Y: "y", Z: "z", ZH: "zh",
};

export function slangOnsetOverrides(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const entry of ENTRIES) {
    const pron = parsePronunciation(entry.phonemes);
    if (!pron) continue;
    const onset = pronunciationOnset(pron);
    const phonemes = onset.split(" ");
    out[entry.word] = pron.phonemes[0].isVowel
      ? entry.word[0]
      : phonemes.map((base) => ONSET_SPELLING[base] ?? base.toLowerCase()).join("");
  }
  return out;
}
