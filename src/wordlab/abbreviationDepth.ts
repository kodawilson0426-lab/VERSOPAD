// VersoPad abbreviation depth (wave 27, lane 7) — shortened-form
// depth for the Word Lab. Original logic and hand-authored tables;
// every gloss below is written for this module, and no dictionary
// text, dataset, or external asset is copied or bundled.
//
// What this module reads, descriptively:
//
//   - an authored catalog of shortened forms in four kinds —
//     acronyms (said as a word: NASA, laser), initialisms (said
//     as letters: FBI, CEO), abbreviations (a written shortening,
//     often dotted: Dr., approx., e.g.), and clippings (a word
//     cut down and said as the shorter word: lab, phone, flu) —
//     each with its expansion candidates, domain, register note,
//     punctuation styles it is seen in, and, for clippings, which
//     part of the longer word survives;
//   - the forms actually present in a passage, including unknown
//     candidates spelling alone can flag (an unlisted all-caps
//     letter sequence, an unlisted dotted form mid-sentence),
//     each labelled candidate rather than claimed;
//   - expansion declared vs undeclared: whether the passage
//     itself spells a form out somewhere — "National Aeronautics
//     and Space Administration (NASA)", "NASA (National …)",
//     "NASA, short for …", "…, abbreviated NASA" — and whether
//     that declaration comes at, before, or after the first bare
//     use, or never appears in the passage at all;
//   - ambiguity: one form, several expansions (PC, Dr., St.,
//     vet, ATM). Every candidate stays open; nearby cue words
//     from the catalog are counted as a lean, never a ruling,
//     unless the caller supplies their own knowledge;
//   - register and punctuation texture: formal titles beside
//     internet initialisms beside settled clippings nobody hears
//     as shortenings any more (bus, zoo, laser), dotted U.S.A.
//     beside undotted USA beside lowercase a.m. — counted as
//     surface texture, in the proportions the passage uses.
//
// Descriptive, never prescriptive: an undeclared FBI is not a
// fault, a dotted U.S.A. is not more correct than USA, LOL in
// dialogue is a register choice this module can name but not
// grade, and a clipping is not a lazy full word. This module
// produces no quality verdict and no suggested replacements; a
// catalog expansion is a candidate reading, not an instruction
// to swap the short form for the long one.
//
// Honesty rules, mirroring prefixDepth.ts / suffixDepth.ts:
// - Acronym vs initialism is a fact about pronunciation, which
//   spelling cannot prove. The catalog records the common saying
//   of listed forms (and marks forms said both ways, like FAQ);
//   an unlisted letter sequence stays "letter-sequence-unknown"
//   rather than being guessed into either kind.
// - Case is evidence, and it cuts both ways. US is catalogued,
//   us the pronoun is not an occurrence; IT is catalogued, it
//   is not. Entries state how case must look to count, so
//   ordinary words are not harvested as shortenings — and an
//   all-caps passage (emphasis, a heading style) makes unknown
//   candidates less certain, which the profile says out loud.
// - "Declared" means declared in this passage. A form every
//   reader of the genre knows (NASA in a space article) still
//   counts undeclared here if the passage never spells it out;
//   the count describes the text, not the audience.
// - A declared expansion that matches no catalog candidate is
//   recorded as the writer's own expansion, not as an error:
//   house forms, coined forms, and senses this catalog has not
//   caught up with all look like that from here.
// - Profiles state their shares and their small-sample status,
//   so three shortened forms are never dressed up as a style.
// - The caller's own abbreviation lexicon wins over the built-in
//   catalog form for form: the writer's tagging of their own
//   shortenings (a coined agency, a house clipping) is the
//   authority, exactly as in prefixDepth.ts.
//
// Scope: English surface forms. Pure functions only: no storage,
// no DOM, no clock, no randomness.
// PRIVACY: same limit as codex.ts — callers must not compute or
// store abbreviation profiles for locked private documents.

import { clampLimit } from "./modes";

// ---------------------------------------------------------------------------
// Vocabulary of the model
// ---------------------------------------------------------------------------

/** Built-in tables are hand-authored guidance; usage moves. */
export const ABBREVIATION_TABLES_VERSION = "abbreviation-depth-1";
export const ABBREVIATION_TABLES_REVIEW_DUE = "2027-06-29";

/**
 * The four kinds of shortened form this module distinguishes,
 * plus the honest unknown for an unlisted letter sequence whose
 * pronunciation spelling cannot settle.
 */
export type AbbreviationKind =
  | "acronym"
  | "initialism"
  | "abbreviation"
  | "clipping"
  | "letter-sequence-unknown";

export const ABBREVIATION_KINDS: readonly AbbreviationKind[] = [
  "acronym", "initialism", "abbreviation", "clipping",
  "letter-sequence-unknown",
];

export interface AbbreviationKindInfo {
  kind: AbbreviationKind;
  label: string;
  description: string;
}

export const ABBREVIATION_KIND_INFO: readonly AbbreviationKindInfo[] = [
  { kind: "acronym", label: "Acronym", description: "Built from initial letters and said as a word: NASA, NATO, laser. Some settle so fully into the language that the capitals drop away (radar, scuba) and the shortening stops being felt at all." },
  { kind: "initialism", label: "Initialism", description: "Built from initial letters and said as letters: FBI, CEO, DIY. The same spelling pattern as an acronym — the difference lives in the mouth, not on the page, which is why unlisted sequences stay unclassified here." },
  { kind: "abbreviation", label: "Abbreviation", description: "A written shortening, often carrying a period: Dr., approx., e.g., kg. Many are read aloud as the full word (Dr. is said doctor), so the shortening exists on the page more than in speech." },
  { kind: "clipping", label: "Clipping", description: "A word cut down and said as the shorter word: lab from laboratory, phone from telephone, flu from influenza. The surviving piece may be the front, the back, or the middle of the longer word." },
  { kind: "letter-sequence-unknown", label: "Letter sequence (saying unknown)", description: "An unlisted run of capitals or dotted letters. Spelling shows a shortened form is likely; whether it is said as a word or as letters cannot be read off the page, so this module leaves both open." },
];

/** Where a form most often lives; a tendency, never a fence. */
export type AbbreviationDomain =
  | "general"
  | "government-military"
  | "business"
  | "technology"
  | "medicine"
  | "academia"
  | "measurement"
  | "titles-address"
  | "everyday-life"
  | "internet";

export const ABBREVIATION_DOMAINS: readonly AbbreviationDomain[] = [
  "general", "government-military", "business", "technology",
  "medicine", "academia", "measurement", "titles-address",
  "everyday-life", "internet",
];

/**
 * The social weather a form tends to travel in. A register note
 * describes where readers usually meet a form; using it elsewhere
 * is a choice with an effect, not a mistake this module flags.
 */
export type AbbreviationRegister =
  | "formal"
  | "neutral"
  | "technical"
  | "everyday"
  | "informal"
  | "internet-informal"
  | "settled";

export const ABBREVIATION_REGISTERS: readonly AbbreviationRegister[] = [
  "formal", "neutral", "technical", "everyday", "informal",
  "internet-informal", "settled",
];

export interface AbbreviationRegisterInfo {
  register: AbbreviationRegister;
  label: string;
  description: string;
}

export const ABBREVIATION_REGISTER_INFO: readonly AbbreviationRegisterInfo[] = [
  { register: "formal", label: "Formal", description: "Titles and courtesies of formal writing: Dr., Mrs., Jr. Their punctuation varies by house and country style (Dr. beside Dr), and both spellings live." },
  { register: "neutral", label: "Neutral", description: "At home in most written registers: etc., vs., approx. in notes and tables. The shortening reads as housekeeping rather than voice." },
  { register: "technical", label: "Technical", description: "Domain shorthand a specialist audience shares: kg, PhD, CPU. Inside the domain it is plain vocabulary; outside it, the same letters carry more explaining weight." },
  { register: "everyday", label: "Everyday", description: "Shortenings of ordinary speech and writing alike: phone, bike, bus. Nobody hears a shortcut being taken." },
  { register: "informal", label: "Informal", description: "A relaxed, spoken flavor on the page: doc, info, ASAP in a note. In dialogue it can be characterization; in a report it is a register signal." },
  { register: "internet-informal", label: "Internet informal", description: "Born in typed conversation: LOL, BTW, FYI in a chat thread. On the page they mark a voice and a medium as much as a meaning." },
  { register: "settled", label: "Settled", description: "Shortenings so fully absorbed that the longer form is history: laser, radar, zoo, flu. Readers meet a word, not an abbreviation." },
];

/** How the shortening is punctuated on the page. */
export type PunctuationStyle = "dotted" | "undotted" | "slash";

export const PUNCTUATION_STYLES: readonly PunctuationStyle[] = [
  "dotted", "undotted", "slash",
];

export interface PunctuationStyleInfo {
  style: PunctuationStyle;
  label: string;
  description: string;
}

export const PUNCTUATION_STYLE_INFO: readonly PunctuationStyleInfo[] = [
  { style: "dotted", label: "Dotted", description: "Periods mark the shortening: U.S.A., e.g., Dr., a.m. The older, more explicit style; many houses now drop the dots in capitals and keep them in lowercase forms." },
  { style: "undotted", label: "Undotted", description: "No periods: USA, FBI, kg, Dr in British style. The common modern dress for capital-letter forms and measurement symbols." },
  { style: "slash", label: "Slash", description: "A slash does the shortening: n/a, w/, c/o. Mostly a notes-and-forms style, compact where space is tight." },
];

/** The casing a surface form wears. */
export type CasePattern =
  | "all-caps"
  | "lowercase"
  | "titlecase"
  | "mixed-case"
  | "single-letter";

export const CASE_PATTERNS: readonly CasePattern[] = [
  "all-caps", "lowercase", "titlecase", "mixed-case", "single-letter",
];

/** For a clipping, which part of the longer word survives. */
export type ClippingPosition = "back" | "front" | "middle" | "respelt";

export const CLIPPING_POSITIONS: readonly ClippingPosition[] = [
  "back", "front", "middle", "respelt",
];

/**
 * How case must look for a catalog form to count as an occurrence.
 * "insensitive" — any casing (lab, NASA, nasa in a casual note).
 * "not-lowercase" — capitals or titlecase, never the plain
 * lowercase word (US but not us, IT but not it, Dr. but not dr
 * mid-word). "exact" — only the listed surface spellings.
 */
export type CaseSensitivity = "insensitive" | "not-lowercase" | "exact";

/** One expansion a form can stand for. Several = ambiguous form. */
export interface AbbreviationExpansion {
  /** Stable id within the entry, e.g. "personal-computer". */
  id: string;
  /** The spelled-out form, as a writer would declare it. */
  text: string;
  /** What it points at, in this module's own plain words. */
  gloss: string;
  /**
   * Nearby words that tend to travel with this expansion. Counted
   * as a lean in a passage, never as a ruling.
   */
  cues: readonly string[];
}

export interface AbbreviationCatalogEntry {
  /** Stable id, e.g. "nasa", "dr", "lab". */
  id: string;
  /** Canonical display form, e.g. "NASA", "Dr.", "lab". */
  display: string;
  /** Other surface spellings seen ("U.S.A.", "Dr", "Ph.D."). */
  variants: readonly string[];
  kind: Exclude<AbbreviationKind, "letter-sequence-unknown">;
  /**
   * True when the form is commonly said both as a word and as
   * letters (FAQ, SQL, ASAP); `kind` then holds the first-named
   * saying and profiles count it there, with the openness noted.
   */
  saidBothWays: boolean;
  /** Every expansion this form commonly stands for. */
  expansions: readonly AbbreviationExpansion[];
  domain: AbbreviationDomain;
  register: AbbreviationRegister;
  /** Punctuation styles this form is commonly seen in. */
  punctuation: readonly PunctuationStyle[];
  caseSensitivity: CaseSensitivity;
  /** Clippings only: which part of the longer word survives. */
  clippingPosition?: ClippingPosition;
  /** Register / usage note, in plain terms. Descriptive only. */
  registerNote: string;
  /** Ambiguity note, when one form carries several expansions. */
  ambiguityNote?: string;
  /** Punctuation / spelling behavior worth a writer's eye. */
  punctuationNote?: string;
}

type ExpansionSpec = readonly [text: string, gloss: string, cues?: readonly string[]];

type EntrySpec = {
  id: string;
  display: string;
  variants?: readonly string[];
  kind: AbbreviationCatalogEntry["kind"];
  saidBothWays?: boolean;
  expansions: readonly ExpansionSpec[];
  domain: AbbreviationDomain;
  register: AbbreviationRegister;
  punctuation?: readonly PunctuationStyle[];
  caseSensitivity?: CaseSensitivity;
  clippingPosition?: ClippingPosition;
  registerNote: string;
  ambiguityNote?: string;
  punctuationNote?: string;
};

function slug(text: string): string {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

function entry(spec: EntrySpec): AbbreviationCatalogEntry {
  return {
    variants: [],
    saidBothWays: false,
    punctuation: ["undotted"],
    caseSensitivity: "insensitive",
    ...spec,
    expansions: spec.expansions.map(([text, gloss, cues]) => ({
      id: slug(text),
      text,
      gloss,
      cues: cues ?? [],
    })),
  };
}

// ---------------------------------------------------------------------------
// The catalog (hand-authored; original wording in every gloss)
// ---------------------------------------------------------------------------

export const ABBREVIATION_CATALOG: readonly AbbreviationCatalogEntry[] = [
  // --- Acronyms: said as a word ---
  entry({ id: "nasa", display: "NASA", kind: "acronym",
    expansions: [["National Aeronautics and Space Administration", "the United States civilian space agency", ["space", "rocket", "orbit", "launch", "astronaut"]]],
    domain: "government-military", register: "neutral",
    registerNote: "A household acronym; in space writing it is plain vocabulary, and passages often use it from the first line without spelling it out." }),
  entry({ id: "nato", display: "NATO", variants: ["N.A.T.O."], kind: "acronym",
    expansions: [["North Atlantic Treaty Organization", "the military alliance of North American and European member states", ["alliance", "member", "treaty", "summit"]]],
    domain: "government-military", register: "neutral", punctuation: ["undotted", "dotted"],
    registerNote: "News-register vocabulary; the dotted spelling belongs to older house styles." }),
  entry({ id: "laser", display: "laser", kind: "acronym",
    expansions: [["light amplification by stimulated emission of radiation", "a device that produces a narrow, intense beam of light", ["beam", "light", "pointer"]]],
    domain: "technology", register: "settled",
    registerNote: "Fully settled: lowercase, pluralized, verbed. Almost no reader hears a shortening, and the expansion is trivia rather than a reading aid." }),
  entry({ id: "radar", display: "radar", kind: "acronym",
    expansions: [["radio detection and ranging", "a system that finds distant objects with radio echoes", ["signal", "screen", "detect"]]],
    domain: "technology", register: "settled",
    registerNote: "Settled like laser; it also lives metaphorically (on my radar) where no device is meant at all." }),
  entry({ id: "scuba", display: "scuba", kind: "acronym",
    expansions: [["self-contained underwater breathing apparatus", "diving gear that carries its own air supply", ["diving", "dive", "tank", "underwater"]]],
    domain: "everyday-life", register: "settled",
    registerNote: "Settled into an ordinary noun and adjective (scuba diving); the expansion rarely surfaces outside word-history talk." }),
  entry({ id: "pin", display: "PIN", kind: "acronym", caseSensitivity: "not-lowercase",
    expansions: [["personal identification number", "the numeric code that unlocks a card or account", ["code", "card", "enter", "bank"]]],
    domain: "business", register: "neutral",
    registerNote: "Capitals keep it apart from the sewing pin; the doubled phrase PIN number is common in speech and is a texture a writer can keep or trim." }),
  entry({ id: "aids", display: "AIDS", kind: "acronym", caseSensitivity: "not-lowercase",
    expansions: [["acquired immunodeficiency syndrome", "the late stage of HIV infection, when the immune system is badly weakened", ["hiv", "immune", "virus", "patient"]]],
    domain: "medicine", register: "technical",
    registerNote: "Capitals distinguish it from the ordinary verb aids; medical writing pairs it with HIV as a set phrase." }),
  entry({ id: "gif", display: "GIF", kind: "acronym", saidBothWays: true,
    expansions: [["Graphics Interchange Format", "an image file format, widely used for short looping animations", ["image", "animated", "loop", "file"]]],
    domain: "technology", register: "everyday",
    registerNote: "Said as a word, with two rival pronunciations readers feel strongly about; the spelling gives no hint which one a voice in dialogue would use." }),
  entry({ id: "faq", display: "FAQ", kind: "initialism", saidBothWays: true,
    expansions: [["frequently asked questions", "a gathered list of common questions and their answers", ["page", "help", "questions", "answers"]]],
    domain: "internet", register: "neutral",
    registerNote: "Said as letters by some, as a word (fack) by others; on a help page it functions as a label more than a phrase." }),
  entry({ id: "sql", display: "SQL", kind: "initialism", saidBothWays: true, caseSensitivity: "not-lowercase",
    expansions: [["Structured Query Language", "the language used to ask questions of a database", ["database", "query", "table", "data"]]],
    domain: "technology", register: "technical",
    registerNote: "Programmers split between saying the letters and saying sequel; dialogue spelling cannot show which a character says." }),
  entry({ id: "asap", display: "ASAP", variants: ["A.S.A.P."], kind: "initialism", saidBothWays: true,
    expansions: [["as soon as possible", "at the earliest moment that can be managed", ["urgent", "please", "send", "need"]]],
    domain: "general", register: "informal", punctuation: ["undotted", "dotted"],
    registerNote: "Said as letters or as a word (ay-sap); in messages it carries urgency, in formal prose a brisker, spoken flavor." }),

  // --- Initialisms: said as letters ---
  entry({ id: "fbi", display: "FBI", kind: "initialism",
    expansions: [["Federal Bureau of Investigation", "the United States federal investigative agency", ["agent", "investigation", "federal", "case"]]],
    domain: "government-military", register: "neutral",
    registerNote: "Crime-fiction and news vocabulary alike; rarely spelled out after a first mention, and often not even then." }),
  entry({ id: "cia", display: "CIA", kind: "initialism",
    expansions: [["Central Intelligence Agency", "the United States foreign intelligence service", ["intelligence", "spy", "agency", "operative"]]],
    domain: "government-military", register: "neutral",
    registerNote: "Like FBI, a form readers are expected to carry; the expansion mostly appears in reference-style writing." }),
  entry({ id: "ceo", display: "CEO", kind: "initialism",
    expansions: [["chief executive officer", "the person at the top of a company's management", ["company", "executive", "board", "founder"]]],
    domain: "business", register: "neutral",
    registerNote: "Business-page plain vocabulary; lowercase ceo appears in casual typing and reads as a register dip." }),
  entry({ id: "diy", display: "DIY", kind: "initialism",
    expansions: [["do it yourself", "making or repairing things oneself rather than hiring it done", ["project", "home", "build", "repair", "craft"]]],
    domain: "everyday-life", register: "everyday",
    registerNote: "Settled enough to act as an adjective (a DIY shelf) and a shelf label in shops." }),
  entry({ id: "eta", display: "ETA", kind: "initialism", caseSensitivity: "not-lowercase",
    expansions: [
      ["estimated time of arrival", "the moment something is expected to arrive", ["arrive", "flight", "delivery", "minutes"]],
      ["edited to add", "a note that a post was changed after posting", ["edit", "post", "added", "update"]],
    ],
    domain: "general", register: "neutral",
    registerNote: "Travel vocabulary in one world, forum vocabulary in another; the surrounding words usually carry the difference.",
    ambiguityNote: "Arrival time in travel and logistics; edited to add in forum and social posts. The same three letters, two unrelated rooms." }),
  entry({ id: "fyi", display: "FYI", kind: "initialism",
    expansions: [["for your information", "flagging something as worth knowing, no reply required", ["note", "heads", "attached", "below"]]],
    domain: "internet", register: "internet-informal",
    registerNote: "Workplace-message shorthand; tone swings from helpful to pointed depending on what follows it." }),
  entry({ id: "btw", display: "BTW", kind: "initialism",
    expansions: [["by the way", "introducing a side remark", ["also", "oh", "anyway"]]],
    domain: "internet", register: "internet-informal",
    registerNote: "Typed-conversation furniture; in narrative prose it marks a texting voice instantly." }),
  entry({ id: "lol", display: "LOL", kind: "initialism",
    expansions: [["laughing out loud", "marking amusement, often softer than literal laughter", ["funny", "haha", "joke"]]],
    domain: "internet", register: "internet-informal",
    registerNote: "Rarely reports actual laughter now; it softens, punctuates, and signals tone, which makes it characterization gold in dialogue." }),
  entry({ id: "ai", display: "AI", kind: "initialism", caseSensitivity: "not-lowercase",
    expansions: [["artificial intelligence", "software that performs tasks associated with human thinking", ["model", "software", "computer", "machine", "data"]]],
    domain: "technology", register: "neutral",
    registerNote: "Capitals separate it from nothing in particular — there is no common lowercase ai word — but house styles still keep the capitals as a signal of the field." }),
  entry({ id: "it", display: "IT", kind: "initialism", caseSensitivity: "exact",
    expansions: [["information technology", "the systems and people that run an organization's computers", ["department", "support", "computer", "network", "ticket"]]],
    domain: "technology", register: "technical",
    registerNote: "Only the capital form counts here; lowercase it is the pronoun, and titlecase It at a sentence head is the pronoun too.",
    ambiguityNote: "One of the sharpest case collisions in English: IT the department against it the pronoun, separated by capitals alone." }),
  entry({ id: "pc", display: "PC", kind: "initialism", caseSensitivity: "not-lowercase",
    expansions: [
      ["personal computer", "a computer meant for one person's use", ["computer", "desktop", "windows", "keyboard", "gaming"]],
      ["politically correct", "avoiding language that might offend a group", ["language", "culture", "speech", "offend"]],
      ["police constable", "a rank in British policing, worn before the surname", ["officer", "constable", "station", "arrest"]],
    ],
    domain: "technology", register: "neutral",
    registerNote: "Three rooms, one door: computing, culture talk, and British policing. Context words do nearly all the separating work.",
    ambiguityNote: "Personal computer, politically correct, and police constable share the letters; a passage that mixes computing and policing leans on surnames and verbs to keep them apart." }),
  entry({ id: "us", display: "US", variants: ["U.S."], kind: "initialism", caseSensitivity: "exact",
    expansions: [["United States", "the country of fifty states in North America", ["america", "american", "states", "federal", "president"]]],
    domain: "general", register: "neutral", punctuation: ["undotted", "dotted"],
    registerNote: "Dotted U.S. is the older newspaper style, undotted US the common modern one; lowercase us is the pronoun and never counts here.",
    punctuationNote: "U.S. with dots and US without are both in wide use; a passage that mixes them shows two house styles at once." }),
  entry({ id: "uk", display: "UK", kind: "initialism", caseSensitivity: "exact",
    expansions: [["United Kingdom", "the country made up of England, Scotland, Wales, and Northern Ireland", ["britain", "british", "london", "england"]]],
    domain: "general", register: "neutral",
    registerNote: "Almost always undotted, unlike its American cousin; the pair US/UK in one passage is a small style fingerprint." }),
  entry({ id: "un", display: "UN", kind: "initialism", caseSensitivity: "exact",
    expansions: [["United Nations", "the international organization of member states", ["nations", "security", "council", "assembly", "peacekeepers"]]],
    domain: "government-military", register: "neutral",
    registerNote: "Capital-only here; lowercase un is a prefix or a dialect word, never this organization." }),
  entry({ id: "atm", display: "ATM", kind: "initialism", caseSensitivity: "not-lowercase",
    expansions: [
      ["automated teller machine", "the cash machine outside a bank", ["cash", "bank", "card", "withdraw", "money"]],
      ["at the moment", "right now, in typed conversation", ["busy", "now", "currently", "sorry"]],
    ],
    domain: "business", register: "neutral",
    registerNote: "Banking vocabulary in one register, chat shorthand in another; a heist scene and a text thread use the same letters for unrelated things.",
    ambiguityNote: "Cash machine against at the moment. Verbs nearby (withdrew, grabbed cash) versus time words (busy, right now) usually settle the lean." }),
  entry({ id: "id", display: "ID", variants: ["I.D."], kind: "initialism", caseSensitivity: "exact",
    expansions: [["identification", "a document or card that proves who someone is", ["card", "show", "license", "check", "photo"]]],
    domain: "general", register: "neutral", punctuation: ["undotted", "dotted"],
    registerNote: "Capital ID is the card; lowercase id is a psychology term and a programming word, and neither counts as this form." }),
  entry({ id: "rsvp", display: "RSVP", variants: ["R.S.V.P."], kind: "initialism",
    expansions: [["répondez s'il vous plaît", "French for please reply, printed on invitations", ["invitation", "reply", "wedding", "party", "guests"]]],
    domain: "everyday-life", register: "formal", punctuation: ["undotted", "dotted"],
    registerNote: "A French borrowing kept whole; it verbs happily in English (RSVP by Friday) while its expansion stays foreign." }),
  entry({ id: "url", display: "URL", kind: "initialism", caseSensitivity: "not-lowercase",
    expansions: [["Uniform Resource Locator", "the address of a page or file on the web", ["link", "address", "web", "browser", "page"]]],
    domain: "technology", register: "technical",
    registerNote: "Technical vocabulary that escaped into general use; most readers use the thing daily without ever expanding the letters." }),
  entry({ id: "cpu", display: "CPU", kind: "initialism", caseSensitivity: "not-lowercase",
    expansions: [["central processing unit", "the main processor chip of a computer", ["processor", "chip", "computer", "speed", "cores"]]],
    domain: "technology", register: "technical",
    registerNote: "Inside computing it is plain vocabulary; a general passage often pairs it with a plain-language gloss on first use." }),
  entry({ id: "md", display: "MD", variants: ["M.D."], kind: "initialism", caseSensitivity: "exact",
    expansions: [
      ["Doctor of Medicine", "the medical degree, worn after a physician's name", ["doctor", "physician", "hospital", "patient"]],
      ["Maryland", "the U.S. state on the Chesapeake Bay", ["state", "baltimore", "annapolis"]],
    ],
    domain: "medicine", register: "formal", punctuation: ["undotted", "dotted"],
    registerNote: "After a name it is a credential; after a city it is a state. Position in the line does the separating.",
    ambiguityNote: "Medical degree against Maryland. A comma and a surname before it lean credential; a city name before it leans state." }),
  entry({ id: "ms", display: "MS", variants: ["M.S."], kind: "initialism", caseSensitivity: "exact",
    expansions: [
      ["multiple sclerosis", "a disease in which the immune system attacks nerve coverings", ["disease", "nerve", "diagnosed", "symptoms"]],
      ["Mississippi", "the U.S. state along the lower Mississippi River", ["state", "jackson", "river"]],
      ["Master of Science", "a graduate degree in a science field", ["degree", "graduate", "university", "thesis"]],
    ],
    domain: "medicine", register: "technical", punctuation: ["undotted", "dotted"],
    registerNote: "Not to confuse with Ms. the title, which carries a lowercase s and usually a period; case and punctuation carry the whole difference.",
    ambiguityNote: "Disease, state, and degree share MS; Ms. the title is a fourth neighbor separated only by casing and a dot." }),
  entry({ id: "pa", display: "PA", kind: "initialism", caseSensitivity: "exact",
    expansions: [
      ["personal assistant", "someone who manages another person's schedule and tasks", ["assistant", "schedule", "boss", "calendar"]],
      ["public address system", "the loudspeaker system in a venue", ["announcement", "loudspeaker", "stadium", "speaker"]],
      ["Pennsylvania", "the U.S. state in the northeast", ["state", "philadelphia", "pittsburgh", "harrisburg"]],
    ],
    domain: "business", register: "neutral",
    registerNote: "Office, venue, and map all claim PA; the words around it — boss, announcement, a city name — carry the reading.",
    ambiguityNote: "Personal assistant, public address system, and Pennsylvania. A passage set in a Philadelphia office could plausibly use all three." }),
  entry({ id: "la", display: "LA", kind: "initialism", caseSensitivity: "exact",
    expansions: [
      ["Los Angeles", "the large city in Southern California", ["angeles", "hollywood", "california", "city"]],
      ["Louisiana", "the U.S. state on the Gulf Coast", ["state", "orleans", "baton", "gulf"]],
    ],
    domain: "general", register: "neutral",
    registerNote: "City against state, both famous; a following state abbreviation or a neighborhood name usually settles the lean.",
    ambiguityNote: "Los Angeles and Louisiana share LA, and a travel passage may visit both in one paragraph." }),
  entry({ id: "dc", display: "DC", variants: ["D.C."], kind: "initialism", caseSensitivity: "exact",
    expansions: [
      ["District of Columbia", "the federal district holding the U.S. capital", ["washington", "capital", "district", "congress"]],
      ["direct current", "electric current flowing in one direction", ["current", "battery", "voltage", "circuit"]],
    ],
    domain: "general", register: "neutral", punctuation: ["undotted", "dotted"],
    registerNote: "Washington, DC against AC/DC on a battery label; the dotted form belongs mostly to the capital.",
    ambiguityNote: "The capital district and direct current; a paired AC nearby leans electrical at once." }),
  entry({ id: "or", display: "OR", kind: "initialism", caseSensitivity: "exact",
    expansions: [
      ["Oregon", "the U.S. state in the Pacific Northwest", ["state", "portland", "salem", "pacific"]],
      ["operating room", "the room where surgery is performed", ["surgery", "surgeon", "patient", "scrubs"]],
    ],
    domain: "general", register: "neutral",
    registerNote: "Only the capitals count; lowercase or is the conjunction and one of the commonest words in English.",
    ambiguityNote: "Oregon against operating room, with the conjunction or standing beside both in lowercase." }),
  entry({ id: "am", display: "AM", variants: ["A.M.", "a.m."], kind: "initialism", caseSensitivity: "exact",
    expansions: [["ante meridiem", "Latin for before midday, marking morning hours", ["morning", "clock", "breakfast", "woke"]]],
    domain: "measurement", register: "neutral", punctuation: ["undotted", "dotted"],
    registerNote: "AM, A.M., and a.m. are three dresses for one form; lowercase am without dots is the verb and never counts here.",
    punctuationNote: "House styles split three ways — AM, A.M., a.m. — and a passage mixing them shows its seams." }),
  entry({ id: "pm", display: "PM", variants: ["P.M.", "p.m."], kind: "initialism", caseSensitivity: "exact",
    expansions: [
      ["post meridiem", "Latin for after midday, marking afternoon and evening hours", ["evening", "afternoon", "dinner", "clock"]],
      ["prime minister", "the head of government in a parliamentary system", ["minister", "parliament", "government", "election"]],
    ],
    domain: "measurement", register: "neutral", punctuation: ["undotted", "dotted"],
    registerNote: "After a clock time it is the afternoon; before a surname it is a head of government.",
    ambiguityNote: "Afternoon marker against prime minister; a numeral before it leans clock, a name after it leans office." }),

  // --- Abbreviations: written shortenings, often dotted ---
  entry({ id: "dr", display: "Dr.", variants: ["Dr"], kind: "abbreviation", caseSensitivity: "not-lowercase",
    expansions: [
      ["Doctor", "a physician, or a holder of a doctoral degree, titled before a name", ["patient", "hospital", "clinic", "appointment", "degree"]],
      ["Drive", "a street type, written after a street name in an address", ["street", "address", "avenue", "road", "lane"]],
    ],
    domain: "titles-address", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "Read aloud as the full word; the dot is common in American style and often dropped in British style (Dr Smith).",
    ambiguityNote: "Doctor before a surname, Drive after a street name. Position beside the name carries the reading.",
    punctuationNote: "Dr. with a dot and Dr without are both standard in different houses; neither is a typo." }),
  entry({ id: "mr", display: "Mr.", variants: ["Mr"], kind: "abbreviation", caseSensitivity: "not-lowercase",
    expansions: [["Mister", "the courtesy title for a man, before his surname", ["sir", "surname", "gentleman"]]],
    domain: "titles-address", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "Said as mister, never as the letters; the dot follows the same house-style split as Dr." }),
  entry({ id: "mrs", display: "Mrs.", variants: ["Mrs"], kind: "abbreviation", caseSensitivity: "not-lowercase",
    expansions: [["Missus", "the courtesy title traditionally for a married woman, before her surname", ["surname", "wife", "madam"]]],
    domain: "titles-address", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "The spelling is a worn-down form of mistress, but it is said missus; the letters no longer spell the saying." }),
  entry({ id: "ms-title", display: "Ms.", variants: ["Ms"], kind: "abbreviation", caseSensitivity: "exact",
    expansions: [["Ms", "the courtesy title for a woman that does not state marital status", ["surname", "madam", "title"]]],
    domain: "titles-address", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "A coined title with no longer word behind it; the lowercase s and the dot keep it apart from MS the disease, state, and degree." }),
  entry({ id: "st", display: "St.", variants: ["St"], kind: "abbreviation", caseSensitivity: "not-lowercase",
    expansions: [
      ["Street", "a street type, written after a street name", ["street", "address", "avenue", "corner", "road"]],
      ["Saint", "a canonized person, titled before a name", ["saint", "church", "cathedral", "feast"]],
    ],
    domain: "titles-address", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "Before a name it is a saint, after a name a street; St. Louis holds both readings in one breath for the unwary.",
    ambiguityNote: "Saint against Street, separated by position: St. Paul the saint and saint-named city, Paul St. the road." }),
  entry({ id: "ave", display: "Ave.", variants: ["Ave"], kind: "abbreviation", caseSensitivity: "not-lowercase",
    expansions: [["Avenue", "a wide street type, written after a street name", ["street", "address", "corner", "boulevard"]]],
    domain: "titles-address", register: "neutral", punctuation: ["dotted", "undotted"],
    registerNote: "Address-block furniture; spelled out in narrative prose more often than in a mailing label." }),
  entry({ id: "blvd", display: "Blvd.", variants: ["Blvd"], kind: "abbreviation", caseSensitivity: "not-lowercase",
    expansions: [["Boulevard", "a broad, often tree-lined street type", ["street", "address", "avenue", "drive"]]],
    domain: "titles-address", register: "neutral", punctuation: ["dotted", "undotted"],
    registerNote: "The consonant skeleton of boulevard; readers say the whole word without thinking of letters." }),
  entry({ id: "dept", display: "Dept.", variants: ["Dept", "dept."], kind: "abbreviation",
    expansions: [["Department", "one division of an organization or store", ["department", "office", "store", "head"]]],
    domain: "business", register: "neutral", punctuation: ["dotted", "undotted"],
    registerNote: "Signage and org-chart shorthand; in prose the full word usually takes its place." }),
  entry({ id: "approx", display: "approx.", variants: ["approx"], kind: "abbreviation",
    expansions: [["approximately", "roughly, near enough for the purpose", ["about", "roughly", "nearly", "around"]]],
    domain: "general", register: "neutral", punctuation: ["dotted", "undotted"],
    registerNote: "Notes-and-tables shorthand; before a number it signals a rounded figure rather than a counted one." }),
  entry({ id: "etc", display: "etc.", variants: ["etc"], kind: "abbreviation",
    expansions: [["et cetera", "Latin for and the rest, closing a list that could continue", ["list", "and", "others", "items"]]],
    domain: "general", register: "neutral", punctuation: ["dotted", "undotted"],
    registerNote: "Said et cetera or simply etcetera; a list-closer whose trailing dot often doubles as the sentence period." }),
  entry({ id: "eg", display: "e.g.", variants: ["eg"], kind: "abbreviation",
    expansions: [["exempli gratia", "Latin for for example, introducing an instance", ["example", "instance", "such", "like"]]],
    domain: "academia", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "Said for example by most readers; the Latin expansion is reference-book knowledge, not reading knowledge.",
    punctuationNote: "e.g. dotted is the common dress; undotted eg appears in some British and technical styles." }),
  entry({ id: "ie", display: "i.e.", variants: ["ie"], kind: "abbreviation",
    expansions: [["id est", "Latin for that is, restating something in other words", ["that", "means", "namely", "other"]]],
    domain: "academia", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "The partner of e.g. and often swapped with it in casual use; i.e. restates, e.g. exemplifies — a distinction of meaning, described here rather than policed." }),
  entry({ id: "vs", display: "vs.", variants: ["vs", "v."], kind: "abbreviation",
    expansions: [["versus", "against, in a contest or a court case", ["against", "match", "court", "game", "versus"]]],
    domain: "general", register: "neutral", punctuation: ["dotted", "undotted"],
    registerNote: "Sports pages and court captions share it; v. alone is the legal dress (Brown v. Board)." }),
  entry({ id: "fig", display: "fig.", variants: ["Fig."], kind: "abbreviation", caseSensitivity: "exact",
    expansions: [["figure", "a numbered diagram or illustration in a document", ["diagram", "illustration", "chart", "shown", "below"]]],
    domain: "academia", register: "technical", punctuation: ["dotted"],
    registerNote: "The dot keeps it apart from the fruit; fig. 3 points at a picture, a fig points at lunch." }),
  entry({ id: "no-number", display: "No.", variants: ["no."], kind: "abbreviation", caseSensitivity: "exact",
    expansions: [["number", "marking a numbered item in a series", ["number", "item", "series", "opus"]]],
    domain: "general", register: "neutral", punctuation: ["dotted"],
    registerNote: "No. 5 is the fifth item; the dot and the following numeral separate it from the word of refusal." }),
  entry({ id: "pp", display: "pp.", variants: ["p."], kind: "abbreviation", caseSensitivity: "exact",
    expansions: [
      ["pages", "a span of pages in a citation", ["pages", "chapter", "cited", "reference"]],
      ["page", "a single page in a citation, written p.", ["page", "chapter", "cited"]],
    ],
    domain: "academia", register: "technical", punctuation: ["dotted"],
    registerNote: "Citation furniture: p. for one page, pp. for several, a doubling that marks the plural.",
    ambiguityNote: "p. and pp. are a matched pair; the doubled letter is the plural signal, easy to miss at reading speed." }),
  entry({ id: "kg", display: "kg", kind: "abbreviation", caseSensitivity: "exact",
    expansions: [["kilogram", "the metric unit of mass, a thousand grams", ["weight", "mass", "grams", "heavy"]]],
    domain: "measurement", register: "technical",
    registerNote: "A measurement symbol rather than a letter abbreviation: no dot, no plural s, a space after the number in formal style (5 kg)." }),
  entry({ id: "cm", display: "cm", kind: "abbreviation", caseSensitivity: "exact",
    expansions: [["centimeter", "a hundredth of a meter, a unit of length", ["length", "height", "width", "long"]]],
    domain: "measurement", register: "technical",
    registerNote: "Like kg, a symbol with fixed dress: lowercase, undotted, unchanged in the plural." }),
  entry({ id: "km", display: "km", kind: "abbreviation", caseSensitivity: "exact",
    expansions: [["kilometer", "a thousand meters, a unit of distance", ["distance", "road", "away", "drive"]]],
    domain: "measurement", register: "technical",
    registerNote: "Road-sign and science vocabulary; said as the full word, written as the symbol." }),
  entry({ id: "mph", display: "mph", kind: "abbreviation",
    expansions: [["miles per hour", "a unit of speed on roads", ["speed", "road", "driving", "limit"]]],
    domain: "measurement", register: "everyday",
    registerNote: "Dashboard vocabulary; the slash form mi/h belongs to technical writing, mph to the road." }),
  entry({ id: "est", display: "est.", variants: ["Est."], kind: "abbreviation", caseSensitivity: "exact",
    expansions: [
      ["established", "founded in a stated year, on signs and labels", ["founded", "since", "year", "shop"]],
      ["estimated", "roughly calculated, before a figure", ["estimate", "roughly", "cost", "figure"]],
    ],
    domain: "business", register: "neutral", punctuation: ["dotted"],
    registerNote: "Est. 1962 on a shop sign, est. $40 in a budget: the following token, year or figure, carries the reading.",
    ambiguityNote: "Established against estimated; a year after it leans founding, a price or count leans estimate." }),
  entry({ id: "inc", display: "Inc.", variants: ["Inc"], kind: "abbreviation", caseSensitivity: "not-lowercase",
    expansions: [["Incorporated", "marking a company formed as a legal corporation", ["company", "corporation", "business", "firm"]]],
    domain: "business", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "Part of a company's legal name; commas around it follow house style rather than meaning." }),
  entry({ id: "ltd", display: "Ltd.", variants: ["Ltd"], kind: "abbreviation", caseSensitivity: "not-lowercase",
    expansions: [["Limited", "marking a company whose owners' liability is limited", ["company", "business", "firm", "british"]]],
    domain: "business", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "The British and Commonwealth counterpart in the company-name slot where American names often carry Inc." }),
  entry({ id: "jr", display: "Jr.", variants: ["Jr"], kind: "abbreviation", caseSensitivity: "not-lowercase",
    expansions: [["Junior", "the younger of two people sharing a name, usually father and son", ["son", "father", "younger", "name"]]],
    domain: "titles-address", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "Said junior; commas before it are a house-style choice that has loosened over time." }),
  entry({ id: "sr", display: "Sr.", variants: ["Sr"], kind: "abbreviation", caseSensitivity: "not-lowercase",
    expansions: [
      ["Senior", "the elder of two people sharing a name", ["father", "elder", "son", "name"]],
      ["Sister", "a nun, titled before her religious name", ["sister", "nun", "convent", "church"]],
    ],
    domain: "titles-address", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "After a surname it is the elder namesake; before a name in a religious setting, a sister.",
    ambiguityNote: "Senior against Sister; position beside the name — after it or before it — carries the reading." }),
  entry({ id: "prof", display: "Prof.", variants: ["Prof"], kind: "abbreviation", caseSensitivity: "not-lowercase",
    expansions: [["Professor", "a senior university teacher, titled before a surname", ["university", "lecture", "students", "research"]]],
    domain: "academia", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "Academic courtesy title; spelled out in narrative more often than in a course listing." }),
  entry({ id: "capt", display: "Capt.", variants: ["Capt"], kind: "abbreviation", caseSensitivity: "not-lowercase",
    expansions: [["Captain", "a military or naval rank, or the person in charge of a ship or team", ["ship", "rank", "officer", "team", "army"]]],
    domain: "government-military", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "Rank titles shorten in lists and captions and spell out in narrative, a rhythm military writing keeps." }),
  entry({ id: "sgt", display: "Sgt.", variants: ["Sgt"], kind: "abbreviation", caseSensitivity: "not-lowercase",
    expansions: [["Sergeant", "a non-commissioned officer rank", ["rank", "officer", "platoon", "army", "police"]]],
    domain: "government-military", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "The consonant skeleton keeps the rank's shape; said as the full word." }),
  entry({ id: "gen", display: "Gen.", variants: ["Gen"], kind: "abbreviation", caseSensitivity: "not-lowercase",
    expansions: [
      ["General", "a high military rank, titled before a surname", ["general", "army", "rank", "officer", "command"]],
      ["Generation", "a cohort grouped by birth years, as in Gen Z", ["generation", "born", "cohort", "young", "z", "x"]],
    ],
    domain: "government-military", register: "formal", punctuation: ["dotted", "undotted"],
    registerNote: "Gen. Grant and Gen Z sit a century apart in flavor; a following surname leans rank, a following letter leans cohort.",
    ambiguityNote: "General against Generation. The dot usually travels with the rank and drops away for the cohort." }),
  entry({ id: "phd", display: "PhD", variants: ["Ph.D."], kind: "abbreviation", caseSensitivity: "exact",
    expansions: [["Doctor of Philosophy", "the research doctorate, worn after a name", ["degree", "doctorate", "university", "thesis", "research"]]],
    domain: "academia", register: "formal", punctuation: ["undotted", "dotted"],
    registerNote: "Mixed case is the fingerprint: capital P, lowercase h, capital D, from the Latin philosophiae doctor. Said as letters.",
    punctuationNote: "PhD undotted and Ph.D. dotted both live; the mixed casing stays either way." }),
  entry({ id: "na", display: "n/a", variants: ["N/A"], kind: "abbreviation",
    expansions: [["not applicable", "marking a form field that does not apply", ["form", "field", "blank", "apply"]]],
    domain: "general", register: "neutral", punctuation: ["slash"],
    registerNote: "Form-filling shorthand; in prose it reads as a shrug unless a character is literally filling a form." }),
  entry({ id: "co-care-of", display: "c/o", kind: "abbreviation",
    expansions: [["care of", "routing mail through an intermediary address", ["mail", "address", "letter", "send"]]],
    domain: "titles-address", register: "neutral", punctuation: ["slash"],
    registerNote: "Envelope vocabulary; the slash pair keeps an old postal courtesy in two letters." }),

  // --- Clippings: a word cut down, said as the shorter word ---
  entry({ id: "lab", display: "lab", kind: "clipping", clippingPosition: "back",
    expansions: [["laboratory", "a room or building equipped for scientific work", ["science", "experiment", "research", "test", "coat"]]],
    domain: "everyday-life", register: "everyday",
    registerNote: "The front of laboratory, now the ordinary word; the full form reads formal or old-fashioned beside it. Also a dog breed's short name in speech, which spelling alone cannot separate." }),
  entry({ id: "phone", display: "phone", kind: "clipping", clippingPosition: "front",
    expansions: [["telephone", "the device for speaking to someone at a distance", ["call", "ring", "number", "answer"]]],
    domain: "everyday-life", register: "everyday",
    registerNote: "The back half of telephone kept, the front dropped; the full word now sounds period or formal." }),
  entry({ id: "photo", display: "photo", kind: "clipping", clippingPosition: "back",
    expansions: [["photograph", "a picture made with a camera", ["camera", "picture", "album", "took"]]],
    domain: "everyday-life", register: "everyday",
    registerNote: "Front-clipped and fully ordinary; photograph is the formal or deliberate choice beside it." }),
  entry({ id: "ad", display: "ad", kind: "clipping", clippingPosition: "back", caseSensitivity: "exact",
    expansions: [["advertisement", "a public notice promoting a product or event", ["advertisement", "commercial", "sell", "campaign", "paper"]]],
    domain: "business", register: "everyday",
    registerNote: "Lowercase ad is the advertisement; capital AD is an era marker, and the casing keeps the two rooms apart." }),
  entry({ id: "exam", display: "exam", kind: "clipping", clippingPosition: "back",
    expansions: [["examination", "a formal test, or a careful inspection", ["test", "school", "pass", "study", "doctor"]]],
    domain: "academia", register: "everyday",
    registerNote: "School and clinic share the clipping; examination in full reads official, exam reads lived." }),
  entry({ id: "gym", display: "gym", kind: "clipping", clippingPosition: "back",
    expansions: [["gymnasium", "a hall or building for exercise and sport", ["exercise", "workout", "weights", "school"]]],
    domain: "everyday-life", register: "everyday",
    registerNote: "The clipping is the everyday word; gymnasium survives in school names and formal description." }),
  entry({ id: "flu", display: "flu", kind: "clipping", clippingPosition: "middle",
    expansions: [["influenza", "the viral illness with fever and aches", ["sick", "fever", "virus", "season", "shot"]]],
    domain: "medicine", register: "settled",
    registerNote: "A middle clipping — neither front nor back survives whole — and fully settled; influenza is the clinical register." }),
  entry({ id: "fridge", display: "fridge", kind: "clipping", clippingPosition: "respelt",
    expansions: [["refrigerator", "the kitchen appliance that keeps food cold", ["kitchen", "cold", "food", "milk", "door"]]],
    domain: "everyday-life", register: "everyday",
    registerNote: "Clipped and respelt with a d the long word never had, so the short form keeps its sound on the page." }),
  entry({ id: "math", display: "math", kind: "clipping", clippingPosition: "back",
    expansions: [["mathematics", "the study of number, quantity, and shape", ["numbers", "class", "homework", "teacher", "algebra"]]],
    domain: "academia", register: "everyday",
    registerNote: "American math against British maths, a one-letter dialect fingerprint in dialogue." }),
  entry({ id: "info", display: "info", kind: "clipping", clippingPosition: "back",
    expansions: [["information", "facts or details about something", ["details", "desk", "more", "contact"]]],
    domain: "general", register: "informal",
    registerNote: "A notch more casual than information; info desk is settled signage, more info in a report is a register dip." }),
  entry({ id: "memo", display: "memo", kind: "clipping", clippingPosition: "back",
    expansions: [["memorandum", "a short written message inside an organization", ["office", "note", "staff", "sent"]]],
    domain: "business", register: "everyday",
    registerNote: "The clipping outlived the full form in offices; memorandum now reads legal or historical." }),
  entry({ id: "demo", display: "demo", kind: "clipping", clippingPosition: "back",
    expansions: [
      ["demonstration", "a showing of how something works, or a public protest", ["show", "product", "protest", "march", "software"]],
      ["demographic", "a slice of the population grouped by age or habits", ["audience", "age", "viewers", "market"]],
    ],
    domain: "general", register: "informal",
    registerNote: "Software demo, street demo, target demo: three workplaces share one clipping.",
    ambiguityNote: "Demonstration (a showing, or a protest) against demographic (an audience slice); verbs of showing or marching lean one way, age words the other." }),
  entry({ id: "bike", display: "bike", kind: "clipping", clippingPosition: "middle",
    expansions: [["bicycle", "the two-wheeled vehicle moved by pedals", ["ride", "pedal", "wheel", "cycle"]]],
    domain: "everyday-life", register: "everyday",
    registerNote: "Built from the middle of bicycle with a respelt ending; it also covers motorbikes in speech, which context separates." }),
  entry({ id: "plane", display: "plane", kind: "clipping", clippingPosition: "front",
    expansions: [["airplane", "the winged aircraft that carries passengers", ["flight", "fly", "airport", "pilot", "landed"]]],
    domain: "everyday-life", register: "everyday",
    registerNote: "The back of airplane; the same spelling is a tool and a geometry word, older tenants the clipping moved in beside." }),
  entry({ id: "mic", display: "mic", kind: "clipping", clippingPosition: "back",
    expansions: [["microphone", "the device that turns sound into an electrical signal", ["stage", "sing", "sound", "drop", "check"]]],
    domain: "everyday-life", register: "informal",
    registerNote: "Stage and studio shorthand, said mike; the spelling mic keeps the clipping visible." }),
  entry({ id: "app", display: "app", kind: "clipping", clippingPosition: "back",
    expansions: [["application", "a program made for a phone or computer task", ["phone", "download", "screen", "install"]]],
    domain: "technology", register: "everyday",
    registerNote: "A recent clipping that conquered quickly; application in full now leans job paperwork in many readers' ears." }),
  entry({ id: "bus", display: "bus", kind: "clipping", clippingPosition: "front",
    expansions: [["omnibus", "the large road vehicle carrying many passengers", ["ride", "stop", "driver", "route", "school"]]],
    domain: "everyday-life", register: "settled",
    registerNote: "The tail of omnibus, settled for over a century; no rider hears a shortening, and the long form is a museum label." }),
  entry({ id: "zoo", display: "zoo", kind: "clipping", clippingPosition: "back",
    expansions: [["zoological garden", "a place where animals are kept for public viewing", ["animals", "visit", "cage", "keeper"]]],
    domain: "everyday-life", register: "settled",
    registerNote: "Clipped from zoological, settled completely; the expansion survives in the formal names of a few institutions." }),
  entry({ id: "cello", display: "cello", kind: "clipping", clippingPosition: "front",
    expansions: [["violoncello", "the large bowed string instrument held between the knees", ["music", "bow", "strings", "orchestra"]]],
    domain: "everyday-life", register: "everyday",
    registerNote: "The back of violoncello kept; the apostrophe form 'cello marks the clipping in older writing and has mostly retired." }),
  entry({ id: "burger", display: "burger", kind: "clipping", clippingPosition: "front",
    expansions: [["hamburger", "a cooked ground-beef patty in a bun", ["eat", "bun", "fries", "grill", "cheese"]]],
    domain: "everyday-life", register: "everyday",
    registerNote: "The back of hamburger, since re-analyzed as a word of its own that builds cheeseburger and veggie burger." }),
  entry({ id: "vet", display: "vet", kind: "clipping", clippingPosition: "back",
    expansions: [
      ["veterinarian", "a doctor who treats animals", ["dog", "cat", "animal", "clinic", "pet"]],
      ["veteran", "a person who served in the armed forces", ["army", "served", "war", "soldier", "benefits"]],
    ],
    domain: "everyday-life", register: "everyday",
    registerNote: "Animal clinic and armed forces share the clipping, and both uses are warm, everyday words.",
    ambiguityNote: "Veterinarian against veteran. A pet nearby leans clinic; a service history nearby leans forces." }),
  entry({ id: "doc", display: "doc", kind: "clipping", clippingPosition: "back",
    expansions: [
      ["doctor", "a physician, addressed or mentioned informally", ["patient", "clinic", "sick", "appointment"]],
      ["document", "a file or written record, in computing talk", ["file", "open", "edit", "shared", "page"]],
    ],
    domain: "everyday-life", register: "informal",
    registerNote: "Hey, doc in a waiting room; send the doc in a work chat. One clipping, two centuries of rooms.",
    ambiguityNote: "Doctor against document. A vocative (hey, doc) leans physician; a verb of sending or editing leans file." }),
  entry({ id: "grad", display: "grad", kind: "clipping", clippingPosition: "back",
    expansions: [
      ["graduate", "a person who has finished a course of study", ["school", "degree", "class", "ceremony"]],
      ["graduate school", "study beyond a first degree, as in grad school", ["school", "degree", "research", "apply"]],
    ],
    domain: "academia", register: "informal",
    registerNote: "Campus shorthand; grad school is the settled phrase, a grad the person.",
    ambiguityNote: "Graduate the person against graduate school the place; a following school leans place, a following verb of finishing leans person." }),
  entry({ id: "dorm", display: "dorm", kind: "clipping", clippingPosition: "back",
    expansions: [["dormitory", "a building where students or workers sleep", ["room", "students", "college", "bed", "hall"]]],
    domain: "academia", register: "everyday",
    registerNote: "Campus everyday word; dormitory in full reads institutional or historical." }),
  entry({ id: "fax", display: "fax", kind: "clipping", clippingPosition: "respelt",
    expansions: [["facsimile", "a copy of a document sent over a phone line", ["send", "machine", "number", "office", "copy"]]],
    domain: "business", register: "everyday",
    registerNote: "Clipped and respelt from facsimile, then verbed (fax it over); the technology faded faster than the word." }),
  entry({ id: "limo", display: "limo", kind: "clipping", clippingPosition: "back",
    expansions: [["limousine", "a long luxury car with a driver", ["car", "driver", "ride", "prom", "airport"]]],
    domain: "everyday-life", register: "everyday",
    registerNote: "The front of limousine with an o ending English clippings favor; the full form keeps a formal sheen." }),
  entry({ id: "typo", display: "typo", kind: "clipping", clippingPosition: "back",
    expansions: [["typographical error", "a small mistake in typed or printed text", ["spelling", "text", "fix", "letter", "mistake"]]],
    domain: "general", register: "everyday",
    registerNote: "Writers' everyday word for a slip of the fingers; the expansion is almost never spelled out." }),
  entry({ id: "intro", display: "intro", kind: "clipping", clippingPosition: "back",
    expansions: [["introduction", "the opening part of a book, song, or meeting", ["beginning", "opening", "song", "chapter", "first"]]],
    domain: "general", register: "informal",
    registerNote: "Music and classroom shorthand alike; introduction in full is the formal dress." }),
  entry({ id: "recap", display: "recap", kind: "clipping", clippingPosition: "back",
    expansions: [["recapitulation", "a brief restating of the main points", ["summary", "episode", "points", "review", "previously"]]],
    domain: "general", register: "everyday",
    registerNote: "The clipping is the living word; recapitulation survives in musicology and rhetoric textbooks." }),
  entry({ id: "specs", display: "specs", kind: "clipping", clippingPosition: "back",
    expansions: [
      ["specifications", "the detailed measurements and features of a product", ["product", "features", "model", "details", "tech"]],
      ["spectacles", "eyeglasses, in informal speech", ["glasses", "eyes", "wear", "nose", "see"]],
    ],
    domain: "technology", register: "informal",
    registerNote: "Product pages and noses share the plural clipping; the singular spec belongs mostly to the product sense.",
    ambiguityNote: "Specifications against spectacles. Tech words lean product; eyes and wearing lean glasses." }),
  entry({ id: "pro", display: "pro", kind: "clipping", clippingPosition: "back",
    expansions: [["professional", "someone paid for a skill, or work of a high standard", ["player", "paid", "skill", "team", "golfer"]]],
    domain: "general", register: "informal",
    registerNote: "Sports and craft shorthand; it also stands in the pros-and-cons pairing, an older Latin borrowing wearing the same spelling." }),
  entry({ id: "teen", display: "teen", kind: "clipping", clippingPosition: "back",
    expansions: [["teenager", "a young person between thirteen and nineteen", ["young", "school", "years", "kid"]]],
    domain: "everyday-life", register: "everyday",
    registerNote: "Clipped from teenager and fully at home as noun and adjective (teen years)." }),
  entry({ id: "combo", display: "combo", kind: "clipping", clippingPosition: "back",
    expansions: [["combination", "a set of things joined together, as a meal or a musical group", ["meal", "group", "band", "together", "set"]]],
    domain: "everyday-life", register: "informal",
    registerNote: "Menu and bandstand shorthand; combination in full is the neutral register." }),
];

// ---------------------------------------------------------------------------
// Catalog access
// ---------------------------------------------------------------------------

/** Lowercase, drop dots and slashes: "U.S.A." -> "usa", "n/a" -> "na". */
export function normalizeAbbreviationForm(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9]/g, "");
}

const CATALOG_BY_KEY = new Map<string, AbbreviationCatalogEntry>();
for (const item of ABBREVIATION_CATALOG) {
  for (const form of [item.display, ...item.variants]) {
    const key = normalizeAbbreviationForm(form);
    // First entry wins a shared key (ms-title's "Ms" vs ms's "MS"
    // normalize alike); exact-surface lookup below disambiguates.
    if (!CATALOG_BY_KEY.has(key)) CATALOG_BY_KEY.set(key, item);
  }
}

/**
 * Catalog entry for a surface form, or null. Exact surface match
 * (display or a listed variant) wins first, so "Ms." finds the
 * title and "MS" the disease/state/degree; otherwise the
 * normalized key is consulted and the entry's case rule decides
 * whether this casing counts at all ("us" finds nothing).
 */
export function abbreviationCatalogEntry(
  form: string,
): AbbreviationCatalogEntry | null {
  const surface = form.trim();
  if (!surface) return null;
  for (const item of ABBREVIATION_CATALOG) {
    if (surface === item.display || item.variants.includes(surface)) return item;
  }
  const found = CATALOG_BY_KEY.get(normalizeAbbreviationForm(surface));
  if (!found) return null;
  return caseCounts(found, surface) ? found : null;
}

function caseCounts(item: AbbreviationCatalogEntry, surface: string): boolean {
  if (item.caseSensitivity === "insensitive") return true;
  if (item.caseSensitivity === "exact") {
    return surface === item.display || item.variants.includes(surface);
  }
  // not-lowercase: any capital letter in the surface counts.
  return /[A-Z]/.test(surface);
}

export function abbreviationsByKind(
  kind: AbbreviationCatalogEntry["kind"],
): AbbreviationCatalogEntry[] {
  return ABBREVIATION_CATALOG.filter((item) => item.kind === kind);
}

export function abbreviationsByRegister(
  register: AbbreviationRegister,
): AbbreviationCatalogEntry[] {
  return ABBREVIATION_CATALOG.filter((item) => item.register === register);
}

export function abbreviationsByDomain(
  domain: AbbreviationDomain,
): AbbreviationCatalogEntry[] {
  return ABBREVIATION_CATALOG.filter((item) => item.domain === domain);
}

/** Entries carrying more than one expansion candidate. */
export function ambiguousAbbreviations(): AbbreviationCatalogEntry[] {
  return ABBREVIATION_CATALOG.filter((item) => item.expansions.length > 1);
}

/** Clippings by which part of the longer word survives. */
export function clippingsByPosition(
  position: ClippingPosition,
): AbbreviationCatalogEntry[] {
  return ABBREVIATION_CATALOG.filter(
    (item) => item.kind === "clipping" && item.clippingPosition === position,
  );
}

// ---------------------------------------------------------------------------
// Surface classification: punctuation and case
// ---------------------------------------------------------------------------

export interface AbbreviationSurface {
  surface: string;
  /** Letters/digits only, lowercase: "U.S.A." -> "usa". */
  normalized: string;
  punctuation: PunctuationStyle;
  casePattern: CasePattern;
  /** Count of letters in the form. */
  letterCount: number;
  hasDigit: boolean;
}

/** Classify how a surface form is dressed: dots, slash, casing. */
export function classifyAbbreviationSurface(surface: string): AbbreviationSurface {
  const trimmed = surface.trim();
  const letters = trimmed.replace(/[^A-Za-z]/g, "");
  const punctuation: PunctuationStyle = trimmed.includes("/")
    ? "slash"
    : trimmed.includes(".")
      ? "dotted"
      : "undotted";
  let casePattern: CasePattern;
  if (letters.length <= 1) casePattern = "single-letter";
  else if (letters === letters.toUpperCase()) casePattern = "all-caps";
  else if (letters === letters.toLowerCase()) casePattern = "lowercase";
  else if (/^[A-Z][a-z]+$/.test(letters)) casePattern = "titlecase";
  else casePattern = "mixed-case";
  return {
    surface: trimmed,
    normalized: normalizeAbbreviationForm(trimmed),
    punctuation,
    casePattern,
    letterCount: letters.length,
    hasDigit: /\d/.test(trimmed),
  };
}

/**
 * The initial letters of an expansion, as a letter sequence would
 * carry them: "National Aeronautics and Space Administration"
 * gives "nasa" — small joining words (and, of, the, for) may be
 * kept or dropped in real forms, so both readings are returned.
 */
export function expansionInitials(expansion: string): {
  withJoiners: string;
  withoutJoiners: string;
} {
  const joiners = new Set(["and", "of", "the", "for", "a", "an", "in", "on", "to"]);
  const words = expansion.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);
  const initial = (w: string) => w[0] ?? "";
  return {
    withJoiners: words.map(initial).join(""),
    withoutJoiners: words.filter((w) => !joiners.has(w)).map(initial).join(""),
  };
}

/**
 * Whether a form's letters line up with an expansion's initials,
 * either keeping or dropping small joining words. A descriptive
 * check for declared expansions; a mismatch is a fact about the
 * pairing (RSVP, PhD, clippings), not an error.
 */
export function initialsLineUp(form: string, expansion: string): boolean {
  const key = normalizeAbbreviationForm(form);
  if (!key) return false;
  const { withJoiners, withoutJoiners } = expansionInitials(expansion);
  return key === withJoiners || key === withoutJoiners;
}

// ---------------------------------------------------------------------------
// Caller lexicon: the writer's own forms win
// ---------------------------------------------------------------------------

export interface AbbreviationLexiconEntry {
  /** Surface form as the writer writes it, e.g. "VLP" or "zine". */
  form: string;
  /** The expansion the writer declares for it. */
  expansion: string;
  kind: AbbreviationCatalogEntry["kind"];
  register: AbbreviationRegister;
  domain: AbbreviationDomain;
  /** The writer's own note about the form. */
  note?: string;
}

const LEXICON_KINDS = new Set<string>([
  "acronym", "initialism", "abbreviation", "clipping",
]);
const LEXICON_REGISTERS = new Set<string>(ABBREVIATION_REGISTERS);
const LEXICON_DOMAINS = new Set<string>(ABBREVIATION_DOMAINS);

/**
 * Validate untrusted caller-lexicon data (saved JSON, imports).
 * Malformed rows are dropped, never repaired into guesses;
 * duplicate forms keep the first row, as the writer listed them.
 */
export function sanitizeAbbreviationLexicon(
  raw: unknown,
): AbbreviationLexiconEntry[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: AbbreviationLexiconEntry[] = [];
  for (const row of raw) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as Record<string, unknown>;
    const form = typeof r.form === "string" ? r.form.trim() : "";
    const expansion = typeof r.expansion === "string" ? r.expansion.trim() : "";
    if (!form || !expansion || form.length > 24 || expansion.length > 160) continue;
    const key = normalizeAbbreviationForm(form);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    out.push({
      form,
      expansion,
      kind: LEXICON_KINDS.has(r.kind as string)
        ? (r.kind as AbbreviationLexiconEntry["kind"])
        : "abbreviation",
      register: LEXICON_REGISTERS.has(r.register as string)
        ? (r.register as AbbreviationRegister)
        : "neutral",
      domain: LEXICON_DOMAINS.has(r.domain as string)
        ? (r.domain as AbbreviationDomain)
        : "general",
      ...(typeof r.note === "string" && r.note.trim()
        ? { note: r.note.trim().slice(0, 240) }
        : {}),
    });
    if (out.length >= 500) break;
  }
  return out;
}

export interface AbbreviationOptions {
  /** The writer's own forms; they win over the catalog form for form. */
  lexicon?: readonly AbbreviationLexiconEntry[];
  /**
   * Caller knowledge resolving an ambiguous form in this text:
   * normalized form -> expansion id or expansion text. A lean the
   * caller asserts, recorded as theirs.
   */
  knownExpansions?: Readonly<Record<string, string>>;
  /** Include unknown spelling candidates (default true). */
  includeCandidates?: boolean;
}

interface ResolvedForm {
  entry: AbbreviationCatalogEntry | null;
  lexiconEntry: AbbreviationLexiconEntry | null;
  kind: AbbreviationKind;
  display: string;
  expansions: readonly AbbreviationExpansion[];
  register: AbbreviationRegister | null;
  domain: AbbreviationDomain | null;
  saidBothWays: boolean;
}

function lexiconMap(
  lexicon: readonly AbbreviationLexiconEntry[] | undefined,
): Map<string, AbbreviationLexiconEntry> {
  const map = new Map<string, AbbreviationLexiconEntry>();
  for (const item of sanitizeAbbreviationLexicon(lexicon ?? [])) {
    map.set(normalizeAbbreviationForm(item.form), item);
  }
  return map;
}

function resolveSurface(
  surface: string,
  lexicon: Map<string, AbbreviationLexiconEntry>,
): ResolvedForm | null {
  const key = normalizeAbbreviationForm(surface);
  const own = lexicon.get(key);
  if (own) {
    return {
      entry: null,
      lexiconEntry: own,
      kind: own.kind,
      display: own.form,
      expansions: [{
        id: slug(own.expansion),
        text: own.expansion,
        gloss: own.note ?? "the writer's own declared expansion",
        cues: [],
      }],
      register: own.register,
      domain: own.domain,
      saidBothWays: false,
    };
  }
  const found = abbreviationCatalogEntry(surface);
  if (!found) return null;
  return {
    entry: found,
    lexiconEntry: null,
    kind: found.kind,
    display: found.display,
    expansions: found.expansions,
    register: found.register,
    domain: found.domain,
    saidBothWays: found.saidBothWays,
  };
}

// ---------------------------------------------------------------------------
// Tokenizing a passage
// ---------------------------------------------------------------------------

export interface AbbreviationToken {
  text: string;
  normalized: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
}

/**
 * Word tokens with offsets. Dotted forms (e.g., U.S.A., a.m.) and
 * slash forms (n/a, c/o) stay whole because the punctuation is
 * the evidence; a trailing period rides along on its word and is
 * sorted out at occurrence time, where the catalog can say
 * whether the dot belongs to the form (Dr.) or to the sentence.
 * Sentence indexes are a reading aid: a period after a known
 * title or dotted form does not open a new sentence here.
 */
export function tokenizeAbbreviationText(text: string): AbbreviationToken[] {
  const tokens: AbbreviationToken[] = [];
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
  const pattern =
    /[A-Za-z]+(?:\/[A-Za-z]+)+|[A-Za-z]+(?:\.[A-Za-z]+)+\.?|[A-Za-z]+(?:['’][A-Za-z]+)?\.?/g;
  let match: RegExpExecArray | null;
  while ((match = pattern.exec(text)) !== null) {
    tokens.push({
      text: match[0],
      normalized: normalizeAbbreviationForm(match[0]),
      start: match.index,
      end: match.index + match[0].length,
      lineIndex: lineOf(match.index),
      sentenceIndex: 0,
    });
  }
  const titleForms = new Set([
    "dr", "mr", "mrs", "ms", "st", "prof", "capt", "sgt", "gen", "jr", "sr",
  ]);
  let sentence = 0;
  for (let i = 0; i < tokens.length; i += 1) {
    tokens[i].sentenceIndex = sentence;
    const next = tokens[i + 1];
    if (!next) break;
    const gap = text.slice(tokens[i].end, next.start);
    const dottedForm = (tokens[i].text.match(/\./g) ?? []).length > 1;
    const endsSentence =
      /[!?]/.test(gap) ||
      (tokens[i].text.endsWith(".") &&
        !dottedForm &&
        !titleForms.has(tokens[i].normalized) &&
        /^[A-Z0-9"“'(]/.test(next.text)) ||
      /\.\s*$/.test(gap);
    if (endsSentence) sentence += 1;
  }
  return tokens;
}

// ---------------------------------------------------------------------------
// Expansion declarations in the passage
// ---------------------------------------------------------------------------

export type DeclarationPattern =
  | "expansion-then-form"
  | "form-then-expansion"
  | "short-for"
  | "abbreviated-as"
  | "known-as";

export const DECLARATION_PATTERNS: readonly DeclarationPattern[] = [
  "expansion-then-form", "form-then-expansion", "short-for",
  "abbreviated-as", "known-as",
];

export interface ExpansionDeclaration {
  /** Surface form as declared, e.g. "NASA" or "Dr." */
  form: string;
  normalized: string;
  display: string;
  /** The spelled-out text the passage itself gives. */
  expansionText: string;
  pattern: DeclarationPattern;
  /** Span of the whole declaration in the passage. */
  start: number;
  end: number;
  /** Span of the short form inside the declaration. */
  formStart: number;
  formEnd: number;
  /**
   * The catalog/lexicon expansion the declared text matches, when
   * it matches one; null when the writer's expansion is their own
   * (a coined form, a house sense) — recorded, not faulted.
   */
  matchedExpansionId: string | null;
  relation: "catalog-candidate" | "caller-lexicon" | "not-in-catalog";
  /** Whether the form's letters line up with the expansion's initials. */
  initialsLineUp: boolean;
}

function cleanPhrase(raw: string): string {
  return raw
    .replace(/^[\s,;:("“']+|[\s,;:)"”']+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function phraseWords(raw: string): string[] {
  return cleanPhrase(raw).split(/\s+/).filter((w) => /[A-Za-z]/.test(w));
}

function matchExpansion(
  resolved: ResolvedForm | null,
  expansionText: string,
): { id: string | null; relation: ExpansionDeclaration["relation"] } {
  if (!resolved) return { id: null, relation: "not-in-catalog" };
  const target = cleanPhrase(expansionText).toLowerCase().replace(/^the\s+/, "");
  for (const candidate of resolved.expansions) {
    if (candidate.text.toLowerCase() === target) {
      return {
        id: candidate.id,
        relation: resolved.lexiconEntry ? "caller-lexicon" : "catalog-candidate",
      };
    }
  }
  return { id: null, relation: "not-in-catalog" };
}

/**
 * Find the expansion phrase ending just before an offset: the
 * longest word-suffix (up to eight words) that either equals a
 * known expansion of the form or lines up with its initials.
 * Returns null when nothing lines up, so "he left (NASA)" is not
 * dressed up as a declaration.
 */
function expansionBefore(
  text: string,
  offset: number,
  form: string,
  resolved: ResolvedForm | null,
): { expansionText: string; start: number } | null {
  const windowStart = Math.max(0, offset - 160);
  const before = text.slice(windowStart, offset);
  const boundary = Math.max(
    before.lastIndexOf(". "), before.lastIndexOf("! "),
    before.lastIndexOf("? "), before.lastIndexOf("\n"),
    before.lastIndexOf("; "), before.lastIndexOf(": "),
  );
  const segment = before.slice(boundary + 1);
  const segmentStart = windowStart + boundary + 1;
  const words = [...segment.matchAll(/[A-Za-z][A-Za-z'’-]*/g)];
  if (words.length === 0) return null;
  const maxWords = Math.min(8, words.length);
  for (let take = maxWords; take >= 1; take -= 1) {
    const slice = words.slice(words.length - take);
    const phrase = slice.map((w) => w[0]).join(" ");
    const bare = phrase.replace(/^(the|a|an)\s+/i, "");
    const known = resolved?.expansions.some(
      (c) => c.text.toLowerCase() === bare.toLowerCase(),
    );
    if (known || initialsLineUp(form, bare)) {
      const first = slice[0];
      const lead = phrase.length - bare.length;
      return {
        expansionText: bare,
        start: segmentStart + (first.index ?? 0) + lead,
      };
    }
  }
  return null;
}

function isCandidateSurface(surface: string): string | null {
  const info = classifyAbbreviationSurface(surface);
  if (info.punctuation === "slash") {
    return /^[A-Za-z]\/[A-Za-z]$/.test(surface.trim())
      ? "unlisted slash form"
      : null;
  }
  // Dotted means dots inside the form (X.Y., e.g.); a lone trailing
  // period is as likely the sentence's as the form's, and that
  // shape is judged separately, mid-sentence only.
  if (/[A-Za-z]\.[A-Za-z]/.test(surface.trim()) && info.letterCount >= 2) {
    return "unlisted dotted form";
  }
  const roman = new Set([
    "II", "III", "IV", "VI", "VII", "VIII", "IX", "XI", "XII",
  ]);
  if (
    info.casePattern === "all-caps" &&
    info.letterCount >= 2 &&
    info.letterCount <= 7 &&
    !roman.has(surface.trim())
  ) {
    return "unlisted all-caps letter sequence; saying unknown";
  }
  return null;
}

/**
 * Every place the passage itself spells a form out. Recognized
 * shapes: "Expansion (FORM)", "FORM (Expansion)", "FORM, short
 * for Expansion", "Expansion, abbreviated as FORM", and
 * "Expansion, known as FORM" when the pairing lines up with a
 * known expansion or the form's initials. A parenthetical that
 * lines up with nothing ("NASA (founded in 1958)") is not
 * claimed as a declaration.
 */
export function findExpansionDeclarations(
  text: string,
  options: AbbreviationOptions = {},
): ExpansionDeclaration[] {
  const lexicon = lexiconMap(options.lexicon);
  const out: ExpansionDeclaration[] = [];
  const seen = new Set<string>();
  const push = (decl: ExpansionDeclaration) => {
    const key = `${decl.formStart}:${decl.pattern}`;
    if (seen.has(key)) return;
    seen.add(key);
    out.push(decl);
  };
  const build = (
    form: string,
    expansionText: string,
    pattern: DeclarationPattern,
    start: number,
    end: number,
    formStart: number,
  ): ExpansionDeclaration => {
    const resolved = resolveSurface(form, lexicon);
    const matched = matchExpansion(resolved, expansionText);
    return {
      form,
      normalized: normalizeAbbreviationForm(form),
      display: resolved?.display ?? form,
      expansionText: cleanPhrase(expansionText),
      pattern,
      start,
      end,
      formStart,
      formEnd: formStart + form.length,
      matchedExpansionId: matched.id,
      relation: matched.relation,
      initialsLineUp: initialsLineUp(form, expansionText),
    };
  };

  // Parenthetical shapes.
  const paren = /\(([^()]{1,120})\)/g;
  let m: RegExpExecArray | null;
  while ((m = paren.exec(text)) !== null) {
    const inside = cleanPhrase(m[1]);
    const insideStart = m.index + 1 + (m[1].length - m[1].trimStart().length);
    const insideWords = phraseWords(inside);
    const insideIsForm =
      insideWords.length === 1 &&
      /^[\w./]{1,16}$/.test(inside) &&
      (resolveSurface(inside, lexicon) !== null ||
        isCandidateSurface(inside) !== null);
    if (insideIsForm) {
      const found = expansionBefore(
        text, m.index, inside, resolveSurface(inside, lexicon),
      );
      if (found) {
        push(build(
          inside, found.expansionText, "expansion-then-form",
          found.start, m.index + m[0].length, insideStart,
        ));
      }
      continue;
    }
    // FORM (Expansion): the token right before the parenthesis.
    const beforeText = text.slice(Math.max(0, m.index - 24), m.index);
    const formMatch = /([A-Za-z][\w./]{0,15})[\s,]*$/.exec(beforeText);
    if (!formMatch) continue;
    const form = formMatch[1].replace(/\.$/, (dot) =>
      resolveSurface(formMatch[1], lexicon) ? dot : "",
    );
    const resolved = resolveSurface(form, lexicon);
    if (!resolved && !isCandidateSurface(form)) continue;
    if (insideWords.length === 0 || insideWords.length > 8) continue;
    if (/\d/.test(inside)) continue;
    const known = resolved?.expansions.some(
      (c) => c.text.toLowerCase() === inside.toLowerCase(),
    );
    const titlecasePhrase = insideWords.every((w) => /^[A-Z]/.test(w));
    if (known || initialsLineUp(form, inside) || titlecasePhrase ||
        insideWords.length === 1) {
      const formStart = m.index - (beforeText.length - (formMatch.index ?? 0));
      push(build(
        form, inside, "form-then-expansion",
        formStart, m.index + m[0].length, formStart,
      ));
    }
  }

  // "FORM, short for Expansion"
  const shortFor =
    /\b([A-Za-z][\w.]{0,15}),?\s+short for\s+([^,.;:()]{2,90})/gi;
  while ((m = shortFor.exec(text)) !== null) {
    const form = m[1];
    if (!resolveSurface(form, lexicon) && !isCandidateSurface(form)) continue;
    const words = phraseWords(m[2]).slice(0, 8);
    if (words.length === 0) continue;
    push(build(
      form, words.join(" "), "short-for",
      m.index, m.index + m[0].length, m.index,
    ));
  }

  // "Expansion, abbreviated (as) FORM" / "Expansion, known as FORM"
  const abbreviated =
    /([^,.;:()]{2,90}),?\s+(abbreviated(?:\s+as)?|known as)\s+([A-Za-z][\w./]{0,15})/gi;
  while ((m = abbreviated.exec(text)) !== null) {
    const form = m[3].replace(/\.$/, "");
    const resolved = resolveSurface(form, lexicon);
    if (!resolved && !isCandidateSurface(form)) continue;
    const formStart = m.index + m[0].length - m[3].length;
    const found = expansionBefore(text, m.index + m[1].length + 1, form, resolved);
    const expansionText = found?.expansionText ??
      (m[2].toLowerCase().startsWith("abbreviated")
        ? phraseWords(m[1]).slice(-6).join(" ")
        : null);
    if (!expansionText) continue;
    push(build(
      form, expansionText,
      m[2].toLowerCase().startsWith("abbreviated")
        ? "abbreviated-as"
        : "known-as",
      found?.start ?? m.index, m.index + m[0].length, formStart,
    ));
  }

  return out.sort((a, b) => a.start - b.start);
}

// ---------------------------------------------------------------------------
// Occurrences in a passage
// ---------------------------------------------------------------------------

export type DeclarationStatus =
  | "declared-at-first-use"
  | "declared-earlier"
  | "declared-later"
  | "undeclared-in-passage";

export const DECLARATION_STATUSES: readonly DeclarationStatus[] = [
  "declared-at-first-use", "declared-earlier", "declared-later",
  "undeclared-in-passage",
];

export interface AmbiguityLean {
  /** Expansion id the evidence leans toward, or null when open. */
  leaningExpansionId: string | null;
  source: "caller-knowledge" | "cue-words" | "open";
  /** Cue words counted near the form, per expansion id. */
  cueCounts: Readonly<Record<string, number>>;
}

export interface AbbreviationOccurrence {
  surface: string;
  normalized: string;
  display: string;
  start: number;
  end: number;
  lineIndex: number;
  sentenceIndex: number;
  kind: AbbreviationKind;
  /** True when the catalog or the caller's lexicon knows the form. */
  known: boolean;
  /** Why an unknown form was flagged; null for known forms. */
  candidateReason: string | null;
  punctuation: PunctuationStyle;
  casePattern: CasePattern;
  register: AbbreviationRegister | null;
  domain: AbbreviationDomain | null;
  expansions: readonly AbbreviationExpansion[];
  ambiguous: boolean;
  saidBothWays: boolean;
  isFirstUse: boolean;
  /** This occurrence is the form inside a declaration. */
  inDeclaration: boolean;
  declaration: DeclarationStatus;
  /** Ambiguity reading; null when the form has one expansion. */
  lean: AmbiguityLean | null;
}

function cueLean(
  occurrenceIndex: number,
  tokens: AbbreviationToken[],
  expansions: readonly AbbreviationExpansion[],
  normalized: string,
  options: AbbreviationOptions,
): AmbiguityLean {
  const cueCounts: Record<string, number> = {};
  for (const candidate of expansions) cueCounts[candidate.id] = 0;
  const window = tokens.slice(
    Math.max(0, occurrenceIndex - 8),
    occurrenceIndex + 9,
  );
  const nearby = new Set(window.map((t) => t.normalized));
  for (const candidate of expansions) {
    for (const cue of candidate.cues) {
      if (nearby.has(normalizeAbbreviationForm(cue))) {
        cueCounts[candidate.id] += 1;
      }
    }
  }
  const known = options.knownExpansions?.[normalized];
  if (known) {
    const hit = expansions.find(
      (c) => c.id === known || c.text.toLowerCase() === known.toLowerCase(),
    );
    if (hit) {
      return { leaningExpansionId: hit.id, source: "caller-knowledge", cueCounts };
    }
  }
  const ranked = [...expansions].sort(
    (a, b) => (cueCounts[b.id] ?? 0) - (cueCounts[a.id] ?? 0),
  );
  const top = ranked[0];
  const second = ranked[1];
  if (top && (cueCounts[top.id] ?? 0) > 0 &&
      (cueCounts[top.id] ?? 0) > (cueCounts[second?.id ?? ""] ?? 0)) {
    return { leaningExpansionId: top.id, source: "cue-words", cueCounts };
  }
  return { leaningExpansionId: null, source: "open", cueCounts };
}

/**
 * Every shortened form in a passage: catalog and caller-lexicon
 * forms under their case rules, plus unknown spelling candidates
 * (unlisted all-caps sequences, dotted forms mid-sentence, slash
 * pairs) labelled as candidates with their saying left open.
 * Each occurrence carries its declaration status in this passage
 * and, for ambiguous forms, a cue-word lean that stays open
 * unless the evidence or the caller leans one way.
 */
export function findAbbreviationForms(
  text: string,
  options: AbbreviationOptions = {},
): AbbreviationOccurrence[] {
  const lexicon = lexiconMap(options.lexicon);
  const tokens = tokenizeAbbreviationText(text);
  const declarations = findExpansionDeclarations(text, options);
  const includeCandidates = options.includeCandidates !== false;

  interface Draft extends Omit<AbbreviationOccurrence, "declaration" | "isFirstUse" | "lean"> {
    tokenIndex: number;
  }
  const drafts: Draft[] = [];

  tokens.forEach((token, tokenIndex) => {
    let surface = token.text;
    let resolved = resolveSurface(surface, lexicon);
    // A trailing period may belong to the sentence, not the form:
    // "the lab." is lab; "Dr." keeps its dot because Dr. resolves.
    if (!resolved && surface.endsWith(".") &&
        (surface.match(/\./g) ?? []).length === 1) {
      const bare = surface.slice(0, -1);
      const bareResolved = resolveSurface(bare, lexicon);
      if (bareResolved) {
        surface = bare;
        resolved = bareResolved;
      }
    } else if (resolved && surface.endsWith(".") &&
        !resolved.entry?.variants.includes(surface) &&
        resolved.entry?.display !== surface &&
        !resolved.lexiconEntry) {
      // Known undotted form wearing the sentence period: "NASA."
      surface = surface.slice(0, -1);
    }
    if (resolved) {
      const info = classifyAbbreviationSurface(surface);
      drafts.push({
        surface,
        normalized: normalizeAbbreviationForm(surface),
        display: resolved.display,
        start: token.start,
        end: token.start + surface.length,
        lineIndex: token.lineIndex,
        sentenceIndex: token.sentenceIndex,
        kind: resolved.kind,
        known: true,
        candidateReason: null,
        punctuation: info.punctuation,
        casePattern: info.casePattern,
        register: resolved.register,
        domain: resolved.domain,
        expansions: resolved.expansions,
        ambiguous: resolved.expansions.length > 1,
        saidBothWays: resolved.saidBothWays,
        inDeclaration: false,
        tokenIndex,
      });
      return;
    }
    if (!includeCandidates) return;
    // Unknown dotted abbreviation mid-sentence: "the dept. of" is
    // catalogued, but "approx. five" shapes generalize — a dotted
    // word followed by a lowercase word or a numeral.
    let candidateSurface = surface;
    let reason = isCandidateSurface(surface);
    if (!reason && surface.endsWith(".") &&
        (surface.match(/\./g) ?? []).length === 1 &&
        surface.length >= 3) {
      const after = text.slice(token.end, token.end + 12);
      if (/^\s+[a-z0-9]/.test(after)) {
        candidateSurface = surface;
        reason = "unlisted dotted form mid-sentence";
      }
    }
    if (!reason) return;
    const info = classifyAbbreviationSurface(candidateSurface);
    drafts.push({
      surface: candidateSurface,
      normalized: normalizeAbbreviationForm(candidateSurface),
      display: candidateSurface,
      start: token.start,
      end: token.start + candidateSurface.length,
      lineIndex: token.lineIndex,
      sentenceIndex: token.sentenceIndex,
      kind: info.punctuation === "dotted" || info.punctuation === "slash"
        ? "abbreviation"
        : "letter-sequence-unknown",
      known: false,
      candidateReason: reason,
      punctuation: info.punctuation,
      casePattern: info.casePattern,
      register: null,
      domain: null,
      expansions: [],
      ambiguous: false,
      saidBothWays: false,
      inDeclaration: false,
      tokenIndex,
    });
  });

  // Declaration status per form.
  const firstUseAt = new Map<string, number>();
  for (const draft of drafts) {
    if (!firstUseAt.has(draft.normalized)) {
      firstUseAt.set(draft.normalized, draft.start);
    }
  }
  const firstDeclarationAt = new Map<string, number>();
  for (const decl of declarations) {
    const prior = firstDeclarationAt.get(decl.normalized);
    if (prior === undefined || decl.formStart < prior) {
      firstDeclarationAt.set(decl.normalized, decl.formStart);
    }
  }

  return drafts.map((draft) => {
    const isFirstUse = firstUseAt.get(draft.normalized) === draft.start;
    const inDeclaration = declarations.some(
      (d) => draft.start >= d.formStart && draft.start < d.formEnd,
    );
    const declaredAt = firstDeclarationAt.get(draft.normalized);
    let declaration: DeclarationStatus;
    if (declaredAt === undefined) declaration = "undeclared-in-passage";
    else if (draft.start < declaredAt) declaration = "declared-later";
    else if (inDeclaration && isFirstUse) declaration = "declared-at-first-use";
    else if (inDeclaration) declaration = "declared-later";
    else declaration = "declared-earlier";
    const { tokenIndex, ...rest } = draft;
    return {
      ...rest,
      isFirstUse,
      inDeclaration,
      declaration,
      lean: draft.ambiguous
        ? cueLean(tokenIndex, tokens, draft.expansions, draft.normalized, options)
        : null,
    };
  });
}

export interface AbbreviationAmbiguity {
  normalized: string;
  display: string;
  occurrences: number;
  expansions: readonly AbbreviationExpansion[];
  /** Cue words counted across all occurrences, per expansion id. */
  cueCounts: Readonly<Record<string, number>>;
  leaningExpansionId: string | null;
  source: AmbiguityLean["source"];
}

/**
 * The ambiguous forms in a passage, aggregated: every expansion
 * candidate stays listed, cue counts are summed across
 * occurrences, and a lean is reported only when one candidate's
 * cues strictly lead or the caller supplied knowledge.
 */
export function abbreviationAmbiguities(
  text: string,
  options: AbbreviationOptions = {},
): AbbreviationAmbiguity[] {
  const occurrences = findAbbreviationForms(text, options)
    .filter((o) => o.ambiguous);
  const byForm = new Map<string, AbbreviationAmbiguity>();
  for (const occurrence of occurrences) {
    let row = byForm.get(occurrence.normalized);
    if (!row) {
      row = {
        normalized: occurrence.normalized,
        display: occurrence.display,
        occurrences: 0,
        expansions: occurrence.expansions,
        cueCounts: Object.fromEntries(
          occurrence.expansions.map((c) => [c.id, 0]),
        ),
        leaningExpansionId: null,
        source: "open",
      };
      byForm.set(occurrence.normalized, row);
    }
    row.occurrences += 1;
    const counts = row.cueCounts as Record<string, number>;
    for (const [id, n] of Object.entries(occurrence.lean?.cueCounts ?? {})) {
      counts[id] = (counts[id] ?? 0) + n;
    }
    if (occurrence.lean?.source === "caller-knowledge") {
      row.leaningExpansionId = occurrence.lean.leaningExpansionId;
      row.source = "caller-knowledge";
    }
  }
  for (const row of byForm.values()) {
    if (row.source === "caller-knowledge") continue;
    const ranked = [...row.expansions].sort(
      (a, b) => (row.cueCounts[b.id] ?? 0) - (row.cueCounts[a.id] ?? 0),
    );
    const top = ranked[0];
    const second = ranked[1];
    if (top && (row.cueCounts[top.id] ?? 0) > 0 &&
        (row.cueCounts[top.id] ?? 0) > (row.cueCounts[second?.id ?? ""] ?? 0)) {
      row.leaningExpansionId = top.id;
      row.source = "cue-words";
    }
  }
  return [...byForm.values()].sort((a, b) => b.occurrences - a.occurrences);
}

// ---------------------------------------------------------------------------
// Passage profile
// ---------------------------------------------------------------------------

/** Below this many words a profile is labelled a small sample. */
export const DEFAULT_SMALL_SAMPLE_WORDS = 50;
/** Default evidence cap; counts always cover the whole text. */
export const DEFAULT_MAX_EVIDENCE = 200;
/** Default word cap for one analysis; truncation is reported. */
export const DEFAULT_MAX_WORDS = 60000;

export interface AbbreviationProfileOptions extends AbbreviationOptions {
  /** Evidence list cap (max 1000). Default 200; counts never capped. */
  maxEvidence?: number;
  /** Word cap for one analysis. Default 60000. */
  maxWords?: number;
  smallSampleWords?: number;
}

export interface AbbreviationCount {
  value: string;
  count: number;
  per100Words: number | null;
  /** Share of all shortened-form occurrences, 0..1. */
  share: number | null;
}

export interface AbbreviationFormCount {
  normalized: string;
  display: string;
  kind: AbbreviationKind;
  known: boolean;
  ambiguous: boolean;
  count: number;
  /** Surface spellings seen, e.g. ["U.S.", "US"]. */
  surfaces: string[];
  declaration: DeclarationStatus;
}

export interface AbbreviationProfile {
  totalWords: number;
  totalOccurrences: number;
  distinctForms: number;
  /** Occurrences per 100 words; null on an empty passage. */
  densityPer100Words: number | null;
  /** Share of words that are shortened forms, 0..1. */
  shortenedShare: number | null;
  smallSample: boolean;
  truncated: boolean;
  byKind: AbbreviationCount[];
  byRegister: AbbreviationCount[];
  byDomain: AbbreviationCount[];
  byPunctuation: AbbreviationCount[];
  byCasePattern: AbbreviationCount[];
  byForm: AbbreviationFormCount[];
  declarations: ExpansionDeclaration[];
  /** Distinct forms the passage spells out somewhere. */
  declaredForms: string[];
  /** Distinct forms used bare and never spelled out here. */
  undeclaredForms: string[];
  /** Distinct forms whose first bare use precedes their declaration. */
  declaredAfterFirstUseForms: string[];
  ambiguousOccurrences: number;
  ambiguousForms: string[];
  unknownCandidateOccurrences: number;
  unknownCandidateForms: string[];
  saidBothWaysOccurrences: number;
  /** Share of distinct forms declared in the passage, 0..1. */
  declaredShare: number | null;
  evidence: AbbreviationOccurrence[];
  /** Descriptive reading notes; never a verdict or a swap. */
  notes: string[];
}

function countRows(
  values: string[],
  totalOccurrences: number,
  totalWords: number,
): AbbreviationCount[] {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return [...counts.entries()]
    .map(([value, count]) => ({
      value,
      count,
      per100Words: totalWords > 0 ? (count / totalWords) * 100 : null,
      share: totalOccurrences > 0 ? count / totalOccurrences : null,
    }))
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

/**
 * The shortened-form texture of a passage: kinds, registers,
 * domains, punctuation and casing dress, which forms the passage
 * itself declares and which it uses bare, where ambiguity sits,
 * and how much is unknown candidate rather than catalogued form.
 * Counts describe the passage; none of them grades it.
 */
export function analyzeAbbreviationProfile(
  text: string,
  options: AbbreviationProfileOptions = {},
): AbbreviationProfile {
  const maxWords = Math.max(
    0,
    Math.min(200000, Math.floor(options.maxWords ?? DEFAULT_MAX_WORDS)),
  );
  const allTokens = tokenizeAbbreviationText(text);
  const truncated = allTokens.length > maxWords;
  const scopedText = truncated && maxWords > 0
    ? text.slice(0, allTokens[maxWords - 1].end)
    : truncated
      ? ""
      : text;
  const tokens = truncated ? allTokens.slice(0, maxWords) : allTokens;
  const totalWords = tokens.length;
  const occurrences = findAbbreviationForms(scopedText, options);
  const declarations = findExpansionDeclarations(scopedText, options);
  const totalOccurrences = occurrences.length;

  const formMap = new Map<string, AbbreviationFormCount>();
  for (const occurrence of occurrences) {
    let row = formMap.get(occurrence.normalized);
    if (!row) {
      row = {
        normalized: occurrence.normalized,
        display: occurrence.display,
        kind: occurrence.kind,
        known: occurrence.known,
        ambiguous: occurrence.ambiguous,
        count: 0,
        surfaces: [],
        declaration: occurrence.declaration,
      };
      formMap.set(occurrence.normalized, row);
    }
    row.count += 1;
    if (!row.surfaces.includes(occurrence.surface)) {
      row.surfaces.push(occurrence.surface);
    }
    // The form-level status names the earliest-use story: a form
    // declared after a bare first use keeps that label.
    if (occurrence.isFirstUse) row.declaration = occurrence.declaration;
    else if (row.declaration === "declared-later" &&
        occurrence.inDeclaration) {
      row.declaration = "declared-later";
    }
  }
  const byForm = [...formMap.values()]
    .sort((a, b) => b.count - a.count || a.display.localeCompare(b.display));

  const declaredForms = byForm
    .filter((f) => f.declaration !== "undeclared-in-passage")
    .map((f) => f.display);
  const undeclaredForms = byForm
    .filter((f) => f.declaration === "undeclared-in-passage")
    .map((f) => f.display);
  const declaredAfterFirstUseForms = byForm
    .filter((f) => f.declaration === "declared-later")
    .map((f) => f.display);
  const ambiguousForms = byForm.filter((f) => f.ambiguous).map((f) => f.display);
  const unknownCandidateForms = byForm
    .filter((f) => !f.known).map((f) => f.display);

  const capsWords = tokens.filter(
    (t) => classifyAbbreviationSurface(t.text).casePattern === "all-caps",
  ).length;
  const notes: string[] = [];
  const smallSampleWords = options.smallSampleWords ?? DEFAULT_SMALL_SAMPLE_WORDS;
  const smallSample = totalWords < smallSampleWords;
  if (totalWords === 0) {
    notes.push("No words to read; the profile is empty rather than zero-styled.");
  } else if (smallSample) {
    notes.push(
      `Small sample: ${totalWords} words. Shares describe this snippet, not a settled style.`,
    );
  }
  if (truncated) {
    notes.push(
      `Analysis capped at ${maxWords} words; counts cover that span only.`,
    );
  }
  if (totalOccurrences === 0 && totalWords > 0) {
    notes.push(
      "No shortened forms found under the catalog's case rules; ordinary words that share spellings (us, it, or) are not counted.",
    );
  }
  if (totalWords > 0 && capsWords / totalWords > 0.3) {
    notes.push(
      "Over a third of the words are all-caps, so unknown letter sequences may be emphasis or heading style rather than shortened forms; candidates here carry that uncertainty.",
    );
  }
  if (declaredForms.length > 0) {
    notes.push(
      `Spelled out in the passage: ${declaredForms.join(", ")}. The declaration is part of the text a reader meets.`,
    );
  }
  if (declaredAfterFirstUseForms.length > 0) {
    notes.push(
      `Used bare before their declaration appears: ${declaredAfterFirstUseForms.join(", ")}. The expansion arrives later in the passage.`,
    );
  }
  if (ambiguousForms.length > 0) {
    notes.push(
      `Forms carrying more than one expansion candidate: ${ambiguousForms.join(", ")}. Nearby words lean the reading; the candidates stay open in the counts.`,
    );
  }
  if (unknownCandidateForms.length > 0) {
    notes.push(
      `Unlisted candidates flagged by spelling alone: ${unknownCandidateForms.join(", ")}. Their expansions and sayings are not claimed here.`,
    );
  }
  const registers = [...new Set(
    occurrences.map((o) => o.register).filter(Boolean),
  )] as AbbreviationRegister[];
  if (registers.length > 1) {
    notes.push(
      `Registers present side by side: ${registers.join(", ")}. The mix itself is part of the passage's voice.`,
    );
  }
  const dotted = occurrences.filter((o) => o.punctuation === "dotted").length;
  const undottedCaps = occurrences.filter(
    (o) => o.punctuation === "undotted" && o.casePattern === "all-caps",
  ).length;
  if (dotted > 0 && undottedCaps > 0) {
    notes.push(
      "Dotted forms and undotted capitals appear together (the U.S.A. beside USA pattern); both dresses are in wide use.",
    );
  }

  return {
    totalWords,
    totalOccurrences,
    distinctForms: byForm.length,
    densityPer100Words: totalWords > 0
      ? (totalOccurrences / totalWords) * 100
      : null,
    shortenedShare: totalWords > 0 ? totalOccurrences / totalWords : null,
    smallSample,
    truncated,
    byKind: countRows(occurrences.map((o) => o.kind), totalOccurrences, totalWords),
    byRegister: countRows(
      occurrences.map((o) => o.register ?? "unknown"),
      totalOccurrences, totalWords,
    ),
    byDomain: countRows(
      occurrences.map((o) => o.domain ?? "unknown"),
      totalOccurrences, totalWords,
    ),
    byPunctuation: countRows(
      occurrences.map((o) => o.punctuation), totalOccurrences, totalWords,
    ),
    byCasePattern: countRows(
      occurrences.map((o) => o.casePattern), totalOccurrences, totalWords,
    ),
    byForm,
    declarations,
    declaredForms,
    undeclaredForms,
    declaredAfterFirstUseForms,
    ambiguousOccurrences: occurrences.filter((o) => o.ambiguous).length,
    ambiguousForms,
    unknownCandidateOccurrences: occurrences.filter((o) => !o.known).length,
    unknownCandidateForms,
    saidBothWaysOccurrences: occurrences.filter((o) => o.saidBothWays).length,
    declaredShare: byForm.length > 0
      ? declaredForms.length / byForm.length
      : null,
    evidence: occurrences.slice(
      0, clampLimit(options.maxEvidence, DEFAULT_MAX_EVIDENCE),
    ),
    notes,
  };
}

// ---------------------------------------------------------------------------
// Comparison and segments
// ---------------------------------------------------------------------------

export interface AbbreviationProfileDelta {
  value: string;
  aCount: number;
  bCount: number;
  aShare: number | null;
  bShare: number | null;
  /** b share minus a share; null when either side is empty. */
  shareDelta: number | null;
}

export interface AbbreviationProfileComparison {
  a: AbbreviationProfile;
  b: AbbreviationProfile;
  kindDeltas: AbbreviationProfileDelta[];
  registerDeltas: AbbreviationProfileDelta[];
  punctuationDeltas: AbbreviationProfileDelta[];
  densityDeltaPer100Words: number | null;
  declaredShareDelta: number | null;
  formsOnlyInA: string[];
  formsOnlyInB: string[];
  formsInBoth: string[];
}

function deltas(
  a: AbbreviationCount[],
  b: AbbreviationCount[],
): AbbreviationProfileDelta[] {
  const values = [...new Set([...a.map((r) => r.value), ...b.map((r) => r.value)])];
  return values
    .map((value) => {
      const aRow = a.find((r) => r.value === value);
      const bRow = b.find((r) => r.value === value);
      const aShare = aRow?.share ?? (a.length > 0 ? 0 : null);
      const bShare = bRow?.share ?? (b.length > 0 ? 0 : null);
      return {
        value,
        aCount: aRow?.count ?? 0,
        bCount: bRow?.count ?? 0,
        aShare,
        bShare,
        shareDelta: aShare !== null && bShare !== null ? bShare - aShare : null,
      };
    })
    .sort((x, y) => Math.abs(y.shareDelta ?? 0) - Math.abs(x.shareDelta ?? 0));
}

/** Two passages' shortened-form textures, side by side. */
export function compareAbbreviationProfiles(
  a: AbbreviationProfile,
  b: AbbreviationProfile,
): AbbreviationProfileComparison {
  const aForms = new Map(a.byForm.map((f) => [f.normalized, f.display]));
  const bForms = new Map(b.byForm.map((f) => [f.normalized, f.display]));
  return {
    a,
    b,
    kindDeltas: deltas(a.byKind, b.byKind),
    registerDeltas: deltas(a.byRegister, b.byRegister),
    punctuationDeltas: deltas(a.byPunctuation, b.byPunctuation),
    densityDeltaPer100Words:
      a.densityPer100Words !== null && b.densityPer100Words !== null
        ? b.densityPer100Words - a.densityPer100Words
        : null,
    declaredShareDelta:
      a.declaredShare !== null && b.declaredShare !== null
        ? b.declaredShare - a.declaredShare
        : null,
    formsOnlyInA: [...aForms.entries()]
      .filter(([key]) => !bForms.has(key)).map(([, display]) => display),
    formsOnlyInB: [...bForms.entries()]
      .filter(([key]) => !aForms.has(key)).map(([, display]) => display),
    formsInBoth: [...aForms.entries()]
      .filter(([key]) => bForms.has(key)).map(([, display]) => display),
  };
}

export function compareAbbreviationTexts(
  aText: string,
  bText: string,
  options: AbbreviationProfileOptions = {},
): AbbreviationProfileComparison {
  return compareAbbreviationProfiles(
    analyzeAbbreviationProfile(aText, options),
    analyzeAbbreviationProfile(bText, options),
  );
}

export interface AbbreviationSegmentInput {
  label: string;
  text: string;
}

export interface AbbreviationSegmentProfile {
  label: string;
  profile: AbbreviationProfile;
}

export interface AbbreviationSegmentShift {
  fromLabel: string;
  toLabel: string;
  densityDeltaPer100Words: number | null;
  declaredShareDelta: number | null;
  newForms: string[];
  droppedForms: string[];
}

export interface AbbreviationSegmentsResult {
  segments: AbbreviationSegmentProfile[];
  shifts: AbbreviationSegmentShift[];
}

/** Validate untrusted segment data; malformed rows are dropped. */
export function sanitizeAbbreviationSegments(
  raw: unknown,
): AbbreviationSegmentInput[] {
  if (!Array.isArray(raw)) return [];
  const out: AbbreviationSegmentInput[] = [];
  for (const row of raw) {
    if (typeof row !== "object" || row === null) continue;
    const r = row as Record<string, unknown>;
    if (typeof r.label !== "string" || typeof r.text !== "string") continue;
    const label = r.label.trim().slice(0, 80);
    if (!label) continue;
    out.push({ label, text: r.text.slice(0, 400000) });
    if (out.length >= 100) break;
  }
  return out;
}

/**
 * Profiles across ordered segments (chapters, scenes, drafts),
 * with the form-level shift between neighbors: which shortened
 * forms arrive, which drop away, how density and declaration
 * share move. Movement is described, never graded.
 */
export function analyzeAbbreviationSegments(
  segments: readonly AbbreviationSegmentInput[],
  options: AbbreviationProfileOptions = {},
): AbbreviationSegmentsResult {
  const clean = sanitizeAbbreviationSegments(segments);
  const profiles = clean.map((segment) => ({
    label: segment.label,
    profile: analyzeAbbreviationProfile(segment.text, options),
  }));
  const shifts: AbbreviationSegmentShift[] = [];
  for (let i = 1; i < profiles.length; i += 1) {
    const comparison = compareAbbreviationProfiles(
      profiles[i - 1].profile, profiles[i].profile,
    );
    shifts.push({
      fromLabel: profiles[i - 1].label,
      toLabel: profiles[i].label,
      densityDeltaPer100Words: comparison.densityDeltaPer100Words,
      declaredShareDelta: comparison.declaredShareDelta,
      newForms: comparison.formsOnlyInB,
      droppedForms: comparison.formsOnlyInA,
    });
  }
  return { segments: profiles, shifts };
}

// ---------------------------------------------------------------------------
// Describing entries and occurrences (reading aids, not verdicts)
// ---------------------------------------------------------------------------

/** One-paragraph reading of a catalog entry. */
export function describeAbbreviationEntry(
  item: AbbreviationCatalogEntry,
): string {
  const kindLabel = ABBREVIATION_KIND_INFO
    .find((k) => k.kind === item.kind)?.label ?? item.kind;
  const expansions = item.expansions
    .map((c) => `${c.text} (${c.gloss})`)
    .join("; or ");
  const parts = [
    `${item.display} — ${kindLabel.toLowerCase()}${item.saidBothWays ? ", said both as a word and as letters" : ""}.`,
    `Stands for ${expansions}.`,
    item.registerNote,
  ];
  if (item.clippingPosition) {
    parts.push(
      `Clipping shape: the ${item.clippingPosition} of the longer word survives.`,
    );
  }
  if (item.ambiguityNote) parts.push(item.ambiguityNote);
  if (item.punctuationNote) parts.push(item.punctuationNote);
  return parts.join(" ");
}

/** One-line reading of an occurrence in its passage. */
export function describeAbbreviationOccurrence(
  occurrence: AbbreviationOccurrence,
): string {
  const kindLabel = ABBREVIATION_KIND_INFO
    .find((k) => k.kind === occurrence.kind)?.label ?? occurrence.kind;
  const declarationText: Record<DeclarationStatus, string> = {
    "declared-at-first-use": "spelled out where it first appears",
    "declared-earlier": "spelled out earlier in the passage",
    "declared-later": "used bare here; its spelling-out arrives later",
    "undeclared-in-passage": "used bare; the passage never spells it out",
  };
  if (!occurrence.known) {
    return `${occurrence.surface} — candidate shortened form (${occurrence.candidateReason ?? "flagged by spelling"}); ${declarationText[occurrence.declaration]}.`;
  }
  const expansions = occurrence.expansions.map((c) => c.text).join(" / ");
  const leanText = occurrence.lean
    ? occurrence.lean.leaningExpansionId
      ? ` Nearby words lean toward ${occurrence.expansions.find((c) => c.id === occurrence.lean?.leaningExpansionId)?.text ?? occurrence.lean.leaningExpansionId} (${occurrence.lean.source}); the other candidates stay open.`
      : " No nearby cue words lean the reading; the candidates stay open."
    : "";
  return `${occurrence.surface} — ${kindLabel.toLowerCase()} for ${expansions}; ${occurrence.punctuation}, ${occurrence.casePattern}; ${declarationText[occurrence.declaration]}.${leanText}`;
}
