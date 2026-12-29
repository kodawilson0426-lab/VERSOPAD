// Rhetoric / figures analyzer (wave 5, lane 4; expanded wave 11,
// lane 8; classical-rhetoric lens E-L5, five-canons lineage).
//
// What this module describes, in lines or prose alike — twenty
// figures in all:
//   - repetition schemes whose shape sits on the page: anaphora
//     (same opening, successive clauses), epistrophe (same ending),
//     symploce (both at once), anadiplosis (a clause's ending word
//     opens the next), epanalepsis (a clause ends where it began),
//     epizeuxis (a word or phrase repeated immediately);
//   - arrangement schemes: parallelism (shared clause frame),
//     antimetabole (two words returning in reverse order),
//     polysyndeton (conjunctions between every member), asyndeton
//     (a comma series with the conjunctions left out), hyperbaton
//     markers (fronting and inversion word order), tricolon
//     (three-member series, as parallel clauses or as a closing
//     list, "patience, courage, and a spare key");
//   - meaning-turning figures, reported as candidates from their
//     markers because the figure itself lives in the reading:
//     antithesis (contrast pairs and constructions), rhetorical
//     questions (negative interrogatives, tag questions, question
//     series, self-answered questions — a plain information
//     question is counted, not flagged), apostrophe (address to
//     the absent or non-human), simile ("like …", "as … as"),
//     personification (non-human subjects with human verbs),
//     litotes (affirming by negating the contrary), oxymoron
//     (contradictory terms set adjacent), and aposiopesis (a line
//     breaking off on an ellipsis or dash);
//   - the five canons (invention, arrangement, style, memory,
//     delivery) as checklist data the writer can work through.
//
// Descriptive, not a grade (§4.0): there is deliberately no score,
// rank, severity, or error field anywhere in this module. A text with
// no figures observed is described that way — plain style is a
// tradition of its own, not a missing ornament. Counts say how often a
// shape occurs; they do not say whether it should.
//
// Honesty rules, same as the rest of the engine: clauses here are
// punctuation segments, not a grammatical parse; parallelism reads a
// function-word skeleton from spelling, not parts of speech; question
// detection needs the question mark the writer typed. Each figure's
// catalog entry states how this module sees it and where that sight
// runs out. Line-opening repetition anywhere in a piece (refrains
// included) is already covered by prosody.ts detectAnaphora; this
// module's anaphora is the stricter classical shape — successive
// clauses — so the two readings can sit side by side.

import { wordsOf } from "./prosody";
import {
  ORIGINAL_PROVENANCE,
  PD_FACTS_PROVENANCE,
  type Provenance,
} from "./types";

/* ------------------------------------------------------------------ */
/* Figure catalog                                                      */
/* ------------------------------------------------------------------ */

export type RhetoricFigureId =
  | "anaphora"
  | "parallelism"
  | "antithesis"
  | "tricolon"
  | "rhetorical-question"
  | "epistrophe"
  | "symploce"
  | "anadiplosis"
  | "epanalepsis"
  | "epizeuxis"
  | "antimetabole"
  | "polysyndeton"
  | "asyndeton"
  | "hyperbaton"
  | "apostrophe"
  | "simile"
  | "personification"
  | "litotes"
  | "oxymoron"
  | "aposiopesis";

/**
 * How directly the text shows the figure. "observed" = the shape is
 * on the page (repeated opening, three-member list). "candidate" =
 * markers of the shape are on the page, but the figure itself turns
 * on meaning or intent (opposed ideas, a question not seeking an
 * answer), which only the writer can confirm.
 */
export type RhetoricCertainty = "observed" | "candidate";

export interface RhetoricFigure {
  id: RhetoricFigureId;
  name: string;
  /** Greek/Latin name where the tradition carries one. */
  classicalName: string;
  definition: string;
  /** What the tradition says the figure can do. A possibility, not a promise. */
  effect: string;
  /** How this module detects it, in plain language. */
  detection: string;
  /** Where that detection runs out. */
  limits: string;
  /** Original example written for VersoPad. */
  example: string;
  provenance: Provenance;
}

function figure(partial: Omit<RhetoricFigure, "provenance">): RhetoricFigure {
  return { ...partial, provenance: PD_FACTS_PROVENANCE };
}

export const RHETORIC_FIGURES: readonly RhetoricFigure[] = [
  figure({
    id: "anaphora",
    name: "Anaphora",
    classicalName: "anaphora (Greek: carrying back)",
    definition:
      "Successive clauses or lines begin with the same word or phrase.",
    effect:
      "The repeated opening sets a drumbeat the changing endings play against; oratory, sermon, slam, and rap traditions all use it to build pressure clause by clause.",
    detection:
      "Consecutive punctuation segments sharing an opening word, with the longest shared opening phrase reported. A two-clause run opening on a bare article or conjunction (\"the … / the …\") is left unreported; three in a row is reported, since that is where the drumbeat becomes hard to read as accident.",
    limits:
      "Only successive clauses count here. A refrain returning after other lines is repetition of a different shape, described by the prosody analyzer's line-opening reading.",
    example: "We carried water. We carried fire. We carried home.",
  }),
  figure({
    id: "parallelism",
    name: "Parallelism",
    classicalName: "parallelismus / isocolon (Greek: equal members)",
    definition:
      "Successive clauses are built on the same grammatical frame, so their contents line up slot by slot.",
    effect:
      "Matching frames make likeness and difference easy to hear at once; the ear compares the words that change because the structure around them holds still.",
    detection:
      "A function-word skeleton (pronouns, articles, prepositions, auxiliaries, conjunctions in place; content words as open slots) plus words repeated at the same position. Shared openings and repeated position words are observed structure; a skeleton match alone is reported as a candidate.",
    limits:
      "There is no part-of-speech parser here: the skeleton is read from spelling and a small function-word table, so genuinely parallel clauses with different function words can pass unseen, and skeleton look-alikes can be flagged as candidates for the writer to judge.",
    example: "She opened the gate for the morning; she closed the gate for the night.",
  }),
  figure({
    id: "antithesis",
    name: "Antithesis",
    classicalName: "antithesis (Greek: setting against)",
    definition:
      "Opposed ideas are set side by side in matching or neighbouring clauses.",
    effect:
      "The opposition sharpens both sides: each term is heard against its contrary, and the clause balance makes the contrast feel weighed rather than merely mentioned.",
    detection:
      "Markers only: contrast pairs from a curated table (light/dark, rise/fall, truth/lie …) inside one clause or across neighbouring clauses, contrast constructions (\"not … but …\", \"either … or …\", \"neither … nor …\", \"versus\"), and negation flips across parallel clauses. Every hit is a candidate.",
    limits:
      "Antithesis lives in the ideas, not the words. A contrast pair can appear without opposed ideas, and opposed ideas can be built from words no table lists. The markers are observed; the opposition is the writer's reading.",
    example: "We asked for light and learned the dark by name.",
  }),
  figure({
    id: "tricolon",
    name: "Tricolon",
    classicalName: "tricolon (Greek: three members)",
    definition:
      "A series of exactly three parallel members — three clauses, or a three-item list closing with \"and\" or \"or\".",
    effect:
      "Three is the smallest series that sets a pattern and then completes it; members that grow in length (the ascending shape) are often heard as a build toward the last member.",
    detection:
      "A run of exactly three parallel or same-opening clauses, three same-ending clauses of similar length, three one-word members, or a comma list of three items. A longer series is not trimmed down to three and called a tricolon; four members are a different shape and are left to the parallelism and anaphora readings.",
    limits:
      "In a list with a lead-in (\"She brought patience, courage, and a spare key\") the first member is read from the end of its segment, so member lengths there are approximate. A tricolon buried inside a longer parallel run is not separated out.",
    example: "She brought patience, courage, and a spare key.",
  }),
  figure({
    id: "rhetorical-question",
    name: "Rhetorical question",
    classicalName: "erotema (Greek: questioning)",
    definition:
      "A question asked for its effect rather than for an answer the speaker lacks.",
    effect:
      "The question recruits the listener: the answer is treated as already shared, so agreeing feels like noticing rather than being persuaded.",
    detection:
      "Candidates only, from markers: negative interrogatives (\"isn't it …?\"), tag questions (\"…, right?\"), set phrases (\"who cares?\", \"what's the point?\"), a series of questions in succession, and a question the next clause answers in answer-shaped words (\"Who will save us? Nobody.\"). A lone plain question is counted as a question and not flagged.",
    limits:
      "Intent is not in the text, and detection needs the question mark: a rhetorical question typed without one, or carried by delivery alone, passes unseen. Dialogue questions are read by the same markers; the writer knows who is really asking.",
    example: "Who counts the rain while the roof is leaking? Nobody.",
  }),
  figure({
    id: "epistrophe",
    name: "Epistrophe",
    classicalName: "epistrophe / epiphora (Greek: turning back upon)",
    definition:
      "Successive clauses or lines end with the same word or phrase.",
    effect:
      "The repeated landing makes each clause arrive at the same place by a different road; the ending becomes the refrain the beginnings argue toward.",
    detection:
      "Consecutive punctuation segments sharing an ending word, with the longest shared ending phrase reported. A two-clause run ending on a bare function word (a lone pronoun or preposition) is left unreported; three in a row is reported, since that is where the landing becomes hard to read as accident.",
    limits:
      "Only successive clauses count here, and each clause needs at least two words. A refrain ending returning after other lines is described by the prosody analyzer's line-ending reading.",
    example: "We carried water home. We carried fire home. We carried bread home.",
  }),
  figure({
    id: "symploce",
    name: "Symploce",
    classicalName: "symploce (Greek: interweaving)",
    definition:
      "Successive clauses share both their opening and their ending, with the middle changing — anaphora and epistrophe woven together.",
    effect:
      "The fixed frame at both ends throws all the weight onto the words that change in the middle, so each substitution is heard at full volume.",
    detection:
      "Successive clauses of at least three words sharing an opening word and an ending word (the two different from each other), not repeating in full, with the longest shared opening and ending phrases reported.",
    limits:
      "The same lines also appear in the anaphora and epistrophe readings; symploce names the combination. A frame shared across non-successive lines is a refrain shape, not read here.",
    example: "We carried water home. We carried fire home.",
  }),
  figure({
    id: "anadiplosis",
    name: "Anadiplosis",
    classicalName: "anadiplosis (Greek: doubling back)",
    definition:
      "A clause ends with a word or phrase and the next clause begins with that same word or phrase, handing the thought over.",
    effect:
      "The handed-over word becomes a hinge: what was a conclusion a moment ago turns into a premise, so chains of cause, blame, or longing can be built link by link.",
    detection:
      "Successive clauses where the ending word or phrase (up to three words, carrying at least one content word) of one is the opening of the next, neither clause consisting of the shared phrase alone. Consecutive handovers are reported as one chain.",
    limits:
      "Only exact word matches count; a synonym or pronoun picking up the same idea (\"the road … it …\") is the same gesture in meaning but not the shape read here.",
    example: "Fear leads to anger. Anger leads to haste. Haste leads home.",
  }),
  figure({
    id: "epanalepsis",
    name: "Epanalepsis",
    classicalName: "epanalepsis (Greek: taking up again)",
    definition:
      "A clause ends with the same word or phrase it began with, closing its own circle.",
    effect:
      "The return frames everything between as a journey out and back; the repeated word is heard the second time with the clause's whole weight behind it.",
    detection:
      "A single clause of at least three words whose opening word or phrase (carrying a content word) returns as its ending, with the longest such frame reported.",
    limits:
      "The frame must sit inside one punctuation segment. A word opening one line and closing a later one is a larger architecture than this reading claims.",
    example: "Home is wherever the road remembers home.",
  }),
  figure({
    id: "epizeuxis",
    name: "Epizeuxis",
    classicalName: "epizeuxis (Greek: fastening together)",
    definition:
      "A word or short phrase is repeated immediately, with nothing between the repetitions.",
    effect:
      "Immediate repetition is emphasis at its most physical — a knock repeated, a name called twice — and it can read as urgency, insistence, grief, or joy depending on the room it is said in.",
    detection:
      "The same word twice or more in a row inside one line, or a two-word phrase repeated back to back (\"hold on, hold on\"). Bare function-word doubles are left unreported; negations and calls (\"no, no, no\") are kept, since those are the classical shape.",
    limits:
      "Repetition across a line break is left to the anaphora and refrain readings. Whether a double is emphasis or a typing stutter is the writer's knowledge, so the shape is described without a verdict either way.",
    example: "Alone, alone, the house kept its own counsel.",
  }),
  figure({
    id: "antimetabole",
    name: "Antimetabole",
    classicalName: "antimetabole (Greek: turning about); the chiasmus shape in exact words",
    definition:
      "Two words return in reverse order in the next clause — A B, then B A — so the second clause mirrors the first.",
    effect:
      "The mirror makes the two terms feel locked together: each is defined by the other, and the reversal can land as wit, justice, or a trap closing.",
    detection:
      "Candidates only: two content words appearing in one order in a clause and the reverse order in the successive clause, with the reversed pair named. Exact words are required; the broader grammatical mirror (chiasmus proper) needs a parse this module does not claim.",
    limits:
      "Any two content words can reverse by accident in ordinary prose, so every hit is a candidate for the writer to judge. Reversals built from synonyms or changed word forms pass unseen.",
    example: "We shape our tools, and our tools shape us.",
  }),
  figure({
    id: "polysyndeton",
    name: "Polysyndeton",
    classicalName: "polysyndeton (Greek: bound together many times)",
    definition:
      "Conjunctions are placed between every member of a series — \"and … and … and …\" — where one would ordinarily do.",
    effect:
      "Each conjunction adds a beat and a breath; the series feels accumulated rather than summarized, as if every member had to be carried in separately.",
    detection:
      "One line carrying the same conjunction (and, or, nor) three or more times, or twice in a short list-shaped line (\"faith and hope and love\"), or three successive clauses each opening on the same conjunction.",
    limits:
      "A long sentence can gather conjunctions by ordinary grammar rather than by design; the count is observed, the deliberateness is the writer's reading. Conjunctions spread across lines without opening them are not gathered up.",
    example: "She packed bread and salt and twine and the good knife.",
  }),
  figure({
    id: "asyndeton",
    name: "Asyndeton",
    classicalName: "asyndeton (Greek: unbound)",
    definition:
      "A series of members is set side by side with the conjunctions left out, commas doing all the joining.",
    effect:
      "Without conjunctions the series moves faster and feels unfinished in a deliberate way, as if the list could keep going past the edge of the line.",
    detection:
      "Candidates only: one line of three or more comma- or semicolon-separated segments of similar, short length carrying no and, or, or nor anywhere in the line.",
    limits:
      "Appositives and parenthetical commas wear the same punctuation, so every hit is a candidate. A series spread over successive lines without commas is ordinary succession here, not read as asyndeton.",
    example: "I came, I saw, I kept the receipt.",
  }),
  figure({
    id: "hyperbaton",
    name: "Hyperbaton",
    classicalName: "hyperbaton (Greek: stepping over)",
    definition:
      "Words are placed out of their ordinary order — a phrase fronted, a subject and auxiliary inverted — so emphasis lands where the displacement puts it.",
    effect:
      "Displaced order makes the ear work a beat longer, and that beat is emphasis: the fronted phrase is heard first and weighed before the sentence settles.",
    detection:
      "Candidates only, from word-order markers: negative-adverb inversion (\"never have I …\", \"only then did we …\"), a fronted directional phrase before the subject (\"through the gate she walked\"), and a fronted demonstrative before the subject (\"this I know\").",
    limits:
      "There is no grammatical parse here, so fronting that is ordinary in the writer's variety or genre can be flagged as a candidate, and subtler displacements (an adjective after its noun, a delayed subject) pass unseen.",
    example: "Through the long gate she walked. Never did she look back.",
  }),
  figure({
    id: "apostrophe",
    name: "Apostrophe",
    classicalName: "apostrophe (Greek: turning away, to address another)",
    definition:
      "The speaker turns to address someone absent, dead, or not human — a night, a city, a grief — as if it could hear.",
    effect:
      "The address makes the absent thing present in the room; the audience overhears an intimacy or an accusation aimed past them, which can feel more direct than being spoken to.",
    detection:
      "Candidates only: a clause opening with the vocative \"O\" or \"Oh\" followed by a content word (\"O night, …\"). The addressee's nature — absent, dead, non-human, or standing right there — is meaning, so the marker is observed and the figure is the writer's to confirm.",
    limits:
      "Vocatives without the O (\"Night, keep what I told you\") and names addressed mid-line pass unseen; distinguishing a person addressed from a thing addressed needs knowledge no word table carries.",
    example: "O night, keep what I told you in the stairwell.",
  }),
  figure({
    id: "simile",
    name: "Simile",
    classicalName: "simile (Latin: likeness); Greek eikon",
    definition:
      "One thing is compared to another with the comparison stated outright, through \"like\" or \"as … as\".",
    effect:
      "The stated comparison borrows the second thing's weather for the first; because the join is visible, the reader can feel both the likeness and the distance it crosses.",
    detection:
      "Candidates only: \"like\" followed by an article or possessive after a verb-shaped or adverb word (\"ran like the wind\"), an \"as … as\" frame outside the set idioms (\"as soon as\" and kin are set aside), and \"as if / as though\" comparison clauses.",
    limits:
      "Literal comparisons (\"she sings like her sister\") carry the same markers, and metaphors without like or as are a different trope this reading does not attempt. Every hit is a candidate.",
    example: "He moved like a rumor through a sleeping town.",
  }),
  figure({
    id: "personification",
    name: "Personification",
    classicalName: "prosopopoeia (Greek: making a face or person)",
    definition:
      "Something non-human — wind, night, a city, a grief — is given human actions, speech, or a body.",
    effect:
      "The non-human thing gains intentions the reader can reckon with; weather becomes mood, a place becomes a character, and abstract pressures get hands.",
    detection:
      "Candidates only, from curated tables: a non-human subject word (wind, night, sea, silence, time …) immediately followed by a human-action verb (whispered, watched, waited, wept …) or a body word (voice, hands, eyes, heart …).",
    limits:
      "The tables are a starting vocabulary, not the language: personification built from unlisted subjects or verbs passes unseen, and a listed pairing can be literal in a fantasy world where the wind really does speak. The writer's world decides.",
    example: "The wind whispered through the broken fence all night.",
  }),
  figure({
    id: "litotes",
    name: "Litotes",
    classicalName: "litotes (Greek: plainness, understatement)",
    definition:
      "A thing is affirmed by negating its contrary — \"not bad\", \"no small thing\" — understating on purpose.",
    effect:
      "The understatement invites the listener to supply the stronger word themselves, so the praise or blame arrives with the listener's own emphasis attached.",
    detection:
      "Candidates only: a negation set against a negative-formed word (\"not uncommon\", \"not unhappy\") or a set understatement phrase (\"not bad\", \"no small\", \"not without\").",
    limits:
      "Negating a contrary can also be plain precision (\"not uncommon\" in a careful report), so every hit is a candidate. Understatement without a negation marker is tone, and tone is not in the word tables.",
    example: "It was not a bad winter, all things considered.",
  }),
  figure({
    id: "oxymoron",
    name: "Oxymoron",
    classicalName: "oxymoron (Greek: sharp-dull)",
    definition:
      "Contradictory terms are set directly against each other — a living death, a deafening silence — so the phrase argues with itself.",
    effect:
      "The contradiction stops the ear for a beat; the two terms qualify each other into a third meaning neither carries alone, which is why the shape suits mixed feelings.",
    detection:
      "Candidates only: two adjacent words forming a contrast pair from the curated table (including spelling variants, \"living death\"), or a set contradictory phrase (\"deafening silence\", \"open secret\", \"alone together\").",
    limits:
      "Adjacent contraries can be a list, a title, or two clauses the punctuation did not separate, and fresh oxymorons built from unlisted words pass unseen. The adjacency is observed; the contradiction is the writer's reading.",
    example: "A deafening silence settled over the kitchen table.",
  }),
  figure({
    id: "aposiopesis",
    name: "Aposiopesis",
    classicalName: "aposiopesis (Greek: becoming silent)",
    definition:
      "A line breaks off unfinished — trailing on an ellipsis or cut by a dash — leaving the rest unsaid.",
    effect:
      "The break makes the unsaid part audible; the listener leans into the gap, and what fills it is often stronger than any ending the speaker could have supplied.",
    detection:
      "Candidates only: a line whose final clause closes on an ellipsis (\"…\" or \"...\") or a dash (\"—\", \"–\", or \"--\"). The punctuation is observed; whether the break is trailing off, interruption, or a held pause is the writer's reading.",
    limits:
      "Ellipses marking omitted quotation and dashes opening a parenthetical that resumes on the next line wear the same marks. A break carried by delivery alone, with no punctuation typed, passes unseen.",
    example: "If you had seen what I saw on that road —",
  }),
];

export const RHETORIC_FIGURE_IDS: readonly RhetoricFigureId[] =
  RHETORIC_FIGURES.map((f) => f.id);

export function getRhetoricFigure(id: string): RhetoricFigure | null {
  return RHETORIC_FIGURES.find((f) => f.id === id) ?? null;
}

/* ------------------------------------------------------------------ */
/* Clauses: punctuation segments, honestly labeled                     */
/* ------------------------------------------------------------------ */

export type RhetoricTextInput = string | readonly string[];

/**
 * One punctuation segment of a line. This is a segment, not a parsed
 * grammatical clause: commas, semicolons, colons, dashes, and sentence
 * punctuation are the boundaries, because those are what the writer
 * put on the page.
 */
export interface RhetoricalClause {
  /** 0-based index across the whole input. */
  index: number;
  /** 0-based line the segment came from. Blank/header lines keep their indexes. */
  lineIndex: number;
  /** 0-based position within its line. */
  indexInLine: number;
  /** Segment text as written, trimmed, without its closing punctuation. */
  text: string;
  /** Words as written (letters and apostrophes; numbers are not words here). */
  words: string[];
  /** Lowercased words, curly apostrophes straightened, possessive 's removed. */
  normalizedWords: string[];
  /** Punctuation that closed the segment, or null at a line end. */
  separatorAfter: string | null;
  isQuestion: boolean;
}

function resolveLines(input: RhetoricTextInput): string[] {
  return typeof input === "string" ? input.split(/\r?\n/) : [...input];
}

/** A line that labels a section rather than carrying text: "[Hook]", "# Verse". */
function isHeaderLine(line: string): boolean {
  const trimmed = line.trim();
  return /^\[[^\]]*\]$/.test(trimmed) || /^#{1,6}\s/.test(trimmed);
}

export function normalizeRhetoricWord(word: string): string {
  return word
    .toLowerCase()
    .replace(/[’‘]/g, "'")
    .replace(/^'+|'+$/g, "")
    .replace(/'s$/, "");
}

const ABBREVIATION_DOT = "\u0001";

/**
 * Split input into punctuation segments. Blank lines and section
 * headers produce no segments but keep their line indexes, so a gap
 * in lineIndex marks a stanza/section break and breaks successive-
 * clause runs. Common abbreviations (Mr., Dr., vs. …) do not split.
 */
export function splitRhetoricalClauses(
  input: RhetoricTextInput,
): RhetoricalClause[] {
  const lines = resolveLines(input);
  const clauses: RhetoricalClause[] = [];
  lines.forEach((rawLine, lineIndex) => {
    if (rawLine.trim() === "" || isHeaderLine(rawLine)) return;
    const protectedLine = rawLine.replace(
      /\b(Mr|Mrs|Ms|Dr|St|vs|etc)\./gi,
      `$1${ABBREVIATION_DOT}`,
    );
    const segments =
      protectedLine.match(/[^,;:!?…—–.]+(?:\.\.\.|[,;:!?…—–.])?|\s-\s/g) ?? [];
    let indexInLine = 0;
    for (const segment of segments) {
      if (/^\s-\s$/.test(segment)) continue;
      const separatorMatch = /(\.\.\.|[,;:!?…—–.])$/.exec(segment.trimEnd());
      const separatorAfter = separatorMatch ? separatorMatch[1] : null;
      const text = segment
        .replaceAll(ABBREVIATION_DOT, ".")
        .replace(/(\.\.\.|[,;:!?…—–.])\s*$/, "")
        .trim()
        .replace(/^["“”'‘’(\[]+|["“”'‘’)\]]+$/g, "")
        .trim();
      const words = wordsOf(text.replace(/[’‘]/g, "'"));
      if (words.length === 0) continue;
      clauses.push({
        index: clauses.length,
        lineIndex,
        indexInLine: indexInLine++,
        text,
        words,
        normalizedWords: words.map(normalizeRhetoricWord),
        separatorAfter,
        isQuestion: separatorAfter === "?",
      });
    }
  });
  return clauses;
}

/**
 * Successive means next segment, same line or the very next line.
 * A blank line or header between segments is a break, not a bridge.
 */
function areSuccessive(a: RhetoricalClause, b: RhetoricalClause): boolean {
  return b.index === a.index + 1 && b.lineIndex - a.lineIndex <= 1;
}

/** Maximal runs of successive clauses where each neighbouring pair passes. */
function successiveRuns(
  clauses: readonly RhetoricalClause[],
  pairPasses: (a: RhetoricalClause, b: RhetoricalClause) => boolean,
): RhetoricalClause[][] {
  const runs: RhetoricalClause[][] = [];
  let current: RhetoricalClause[] = [];
  for (const clause of clauses) {
    const prev = current[current.length - 1];
    if (prev && areSuccessive(prev, clause) && pairPasses(prev, clause)) {
      current.push(clause);
    } else {
      if (current.length >= 2) runs.push(current);
      current = [clause];
    }
  }
  if (current.length >= 2) runs.push(current);
  return runs;
}

/* ------------------------------------------------------------------ */
/* Hits                                                                */
/* ------------------------------------------------------------------ */

export type TricolonLengthPattern = "even" | "ascending" | "descending" | "mixed";

export interface RhetoricHit {
  figure: RhetoricFigureId;
  /** Catalog name, e.g. "Anaphora". */
  label: string;
  /** 0-based line indexes involved, ascending, each once. */
  lines: number[];
  /** 0-based clause indexes involved, ascending. */
  clauseIndexes: number[];
  /** The clause/member texts as written, in order. */
  evidence: string[];
  /** What was actually seen: repeated opening, contrast pair, construction … */
  markers: string[];
  /** Descriptive reading of the shape. Never a verdict on the writing. */
  description: string;
  certainty: RhetoricCertainty;
  /** Tricolon only: always 3 — longer series are not reported as tricolons. */
  memberCount?: number;
  /** Tricolon only: word count of each member, in order. */
  memberWordCounts?: number[];
  /** Tricolon only: how member lengths move. */
  lengthPattern?: TricolonLengthPattern;
}

function makeHit(
  figureId: RhetoricFigureId,
  clauses: readonly RhetoricalClause[],
  markers: string[],
  description: string,
  certainty: RhetoricCertainty,
  extra?: Partial<RhetoricHit>,
): RhetoricHit {
  return {
    figure: figureId,
    label: getRhetoricFigure(figureId)?.name ?? figureId,
    lines: [...new Set(clauses.map((c) => c.lineIndex))].sort((a, b) => a - b),
    clauseIndexes: clauses.map((c) => c.index),
    evidence: clauses.map((c) => c.text),
    markers,
    description,
    certainty,
    ...extra,
  };
}

/** Longest word-for-word opening shared by every clause in the run. */
function sharedOpening(clauses: readonly RhetoricalClause[]): string[] {
  const first = clauses[0]?.normalizedWords ?? [];
  let length = first.length;
  for (const clause of clauses.slice(1)) {
    let i = 0;
    while (
      i < length &&
      i < clause.normalizedWords.length &&
      clause.normalizedWords[i] === first[i]
    ) {
      i++;
    }
    length = i;
  }
  return first.slice(0, length);
}

/* ------------------------------------------------------------------ */
/* Anaphora                                                            */
/* ------------------------------------------------------------------ */

/**
 * Openings too light to carry a two-clause anaphora reading on their
 * own. Three in a row still counts: that is the drumbeat shape.
 */
const WEAK_OPENERS: ReadonlySet<string> = new Set([
  "the", "a", "an", "and", "but", "or", "nor", "so", "yet",
]);

function anaphoraRuns(clauses: readonly RhetoricalClause[]): RhetoricalClause[][] {
  return successiveRuns(
    clauses,
    (a, b) =>
      a.normalizedWords.length > 0 &&
      a.normalizedWords[0] === b.normalizedWords[0],
  ).filter((run) => {
    const opening = sharedOpening(run);
    return (
      opening.length >= 2 ||
      run.length >= 3 ||
      !WEAK_OPENERS.has(opening[0] ?? "")
    );
  });
}

function anaphoraHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  return anaphoraRuns(clauses).map((run) => {
    const opening = sharedOpening(run);
    const exactRepetition = run.every(
      (c) => c.normalizedWords.length === opening.length,
    );
    const markers = [
      `repeated opening “${opening.join(" ")}” across ${run.length} successive clauses`,
    ];
    if (exactRepetition) markers.push("the clauses repeat in full");
    return makeHit(
      "anaphora",
      run,
      markers,
      exactRepetition
        ? `Each successive clause repeats “${opening.join(" ")}” in full — the refrain shape of anaphora, where the return itself is the emphasis.`
        : `Successive clauses open on “${opening.join(" ")}” while their endings change — the drumbeat shape classical rhetoric calls anaphora.`,
      "observed",
    );
  });
}

/** Anaphora across successive clauses (see catalog entry for the exact rule). */
export function detectRhetoricalAnaphora(
  input: RhetoricTextInput,
): RhetoricHit[] {
  return anaphoraHits(splitRhetoricalClauses(input));
}

/* ------------------------------------------------------------------ */
/* Parallelism: function-word skeleton + position anchors              */
/* ------------------------------------------------------------------ */

const PRONOUNS: ReadonlySet<string> = new Set(
  "i you he she it we they me him her us them my your his its our their mine yours ours theirs this that these those who whom what which".split(" "),
);
const ARTICLES: ReadonlySet<string> = new Set(["the", "a", "an"]);
const PREPOSITIONS: ReadonlySet<string> = new Set(
  "of to in on at for with by from into onto upon over under through between among against before after behind beyond within without about around across along toward towards off per via".split(" "),
);
const AUXILIARIES: ReadonlySet<string> = new Set(
  "am is are was were be been being do does did have has had will would shall should can could may might must".split(" "),
);
const CONJUNCTIONS: ReadonlySet<string> = new Set(
  "and but or nor yet so if when while because although though unless until as than".split(" "),
);
const NEGATIONS: ReadonlySet<string> = new Set([
  "not", "no", "never", "none", "nobody", "nothing", "nowhere", "neither",
]);

function isNegation(word: string): boolean {
  return NEGATIONS.has(word) || word.endsWith("n't");
}

/** Skeleton class of one normalized word, from spelling and function tables. */
function wordClass(word: string): string {
  if (PRONOUNS.has(word)) return "pronoun";
  if (ARTICLES.has(word)) return "article";
  if (PREPOSITIONS.has(word)) return "preposition";
  if (AUXILIARIES.has(word)) return "auxiliary";
  if (CONJUNCTIONS.has(word)) return "conjunction";
  if (isNegation(word)) return "negation";
  // Spelling hints only: -ing/-ed/-ly endings often mark the same slot
  // in matching clauses ("quietly / slowly"), so they share a class.
  if (word.length > 4 && word.endsWith("ing")) return "content-ing";
  if (word.length > 3 && word.endsWith("ed")) return "content-ed";
  if (word.length > 3 && word.endsWith("ly")) return "content-ly";
  return "content";
}

interface ParallelismReading {
  parallel: boolean;
  certainty: RhetoricCertainty;
  markers: string[];
}

function readParallelism(
  a: RhetoricalClause,
  b: RhetoricalClause,
): ParallelismReading {
  const none: ParallelismReading = { parallel: false, certainty: "candidate", markers: [] };
  const aWords = a.normalizedWords;
  const bWords = b.normalizedWords;
  if (aWords.length < 2 || bWords.length < 2) return none;
  const lengthDiff = Math.abs(aWords.length - bWords.length);
  if (lengthDiff > 2) return none;

  const exact = aWords.join(" ") === bWords.join(" ");
  const opening = sharedOpening([a, b]);

  // Best alignment (start-aligned, or shifted by one for a dropped
  // article and the like): most position anchors, then skeleton match.
  let best = { anchors: [] as string[], skeletonMatches: 0, offset: 0 };
  for (const offset of [0, -1, 1]) {
    const anchors: string[] = [];
    let skeletonMatches = 0;
    for (let i = 0; i < aWords.length; i++) {
      const j = i + offset;
      if (j < 0 || j >= bWords.length) continue;
      if (aWords[i] === bWords[j]) anchors.push(aWords[i]);
      if (wordClass(aWords[i]) === wordClass(bWords[j])) skeletonMatches++;
    }
    if (
      anchors.length * 2 + skeletonMatches >
      best.anchors.length * 2 + best.skeletonMatches
    ) {
      best = { anchors, skeletonMatches, offset };
    }
  }
  const skeletonShare =
    best.skeletonMatches / Math.max(aWords.length, bWords.length);
  const skeleton = aWords.map(wordClass).join(" ");

  const markers: string[] = [];
  if (exact) markers.push("the clauses repeat in full");
  if (opening.length >= 2) {
    markers.push(`shared opening “${opening.join(" ")}”`);
  }
  if (best.anchors.length >= 2) {
    markers.push(
      `same words at the same positions: ${[...new Set(best.anchors)].join(", ")}`,
    );
  }
  if (skeletonShare === 1) {
    markers.push(`matching function-word skeleton (${skeleton})`);
  }

  const observedShape =
    exact ||
    opening.length >= 2 ||
    (best.anchors.length >= 2 && skeletonShare >= 0.6 && lengthDiff <= 1);
  const skeletonOnlyShape =
    skeletonShare === 1 && aWords.length >= 4 && best.anchors.length >= 1;
  if (!observedShape && !skeletonOnlyShape) return none;
  return {
    parallel: true,
    certainty: observedShape ? "observed" : "candidate",
    markers,
  };
}

function parallelismRuns(
  clauses: readonly RhetoricalClause[],
): { run: RhetoricalClause[]; readings: ParallelismReading[] }[] {
  const runs = successiveRuns(
    clauses,
    (a, b) => readParallelism(a, b).parallel,
  );
  return runs.map((run) => ({
    run,
    readings: run.slice(1).map((clause, i) => readParallelism(run[i], clause)),
  }));
}

function parallelismHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  return parallelismRuns(clauses).map(({ run, readings }) => {
    const markers = [...new Set(readings.flatMap((r) => r.markers))];
    const certainty: RhetoricCertainty = readings.every(
      (r) => r.certainty === "observed",
    )
      ? "observed"
      : "candidate";
    const counts = run.map((c) => c.normalizedWords.length).join(", ");
    return makeHit(
      "parallelism",
      run,
      markers,
      certainty === "observed"
        ? `${run.length} successive clauses share a frame (word counts ${counts}), so the words that change line up slot by slot — the shape classical rhetoric calls parallelism.`
        : `${run.length} successive clauses share a function-word skeleton (word counts ${counts}) with few repeated words — a parallelism candidate for the writer to judge, since no part-of-speech parse stands behind the skeleton.`,
      certainty,
    );
  });
}

/** Parallel successive clauses, by skeleton and position anchors. */
export function detectParallelism(input: RhetoricTextInput): RhetoricHit[] {
  return parallelismHits(splitRhetoricalClauses(input));
}

/* ------------------------------------------------------------------ */
/* Antithesis markers                                                  */
/* ------------------------------------------------------------------ */

/**
 * Curated contrast pairs: strict antonyms and conventional oppositions
 * (fire/ice, sun/moon). Original table of standard pairs; content
 * words only — function-word oppositions (in/out, on/off) would flood
 * ordinary prose and are deliberately absent.
 */
export const ANTITHESIS_CONTRAST_PAIRS: readonly (readonly [string, string])[] = [
  ["light", "dark"], ["day", "night"], ["life", "death"], ["live", "die"],
  ["love", "hate"], ["heaven", "hell"], ["rise", "fall"], ["high", "low"],
  ["beginning", "end"], ["first", "last"], ["old", "young"], ["new", "old"],
  ["hot", "cold"], ["fire", "ice"], ["fire", "water"], ["sun", "moon"],
  ["war", "peace"], ["win", "lose"], ["victory", "defeat"], ["gain", "loss"],
  ["give", "take"], ["come", "go"], ["stay", "leave"], ["silence", "noise"],
  ["truth", "lie"], ["free", "captive"], ["freedom", "slavery"],
  ["rich", "poor"], ["strong", "weak"], ["courage", "fear"],
  ["hope", "despair"], ["joy", "sorrow"], ["laugh", "cry"],
  ["friend", "enemy"], ["build", "destroy"], ["open", "close"],
  ["remember", "forget"], ["awake", "asleep"], ["dream", "reality"],
  ["past", "future"], ["yesterday", "tomorrow"], ["north", "south"],
  ["east", "west"], ["black", "white"], ["sweet", "bitter"],
  ["soft", "hard"], ["calm", "storm"], ["summer", "winter"],
  ["birth", "death"], ["alpha", "omega"], ["saint", "sinner"],
  ["angel", "demon"], ["master", "servant"], ["always", "never"],
  ["everything", "nothing"], ["everyone", "nobody"], ["above", "below"],
];

export const ANTITHESIS_PAIRS_PROVENANCE: Provenance = ORIGINAL_PROVENANCE;

/**
 * Light spelling variants for pair matching only: plurals and common
 * verb endings ("lies" → lie, "loved" → love, "darkness" → dark).
 * This is a matching convenience, not a stemmer, and it is never
 * shown to the writer as analysis.
 */
function wordVariants(word: string): Set<string> {
  const variants = new Set([word]);
  if (word.endsWith("ies") && word.length > 3) variants.add(`${word.slice(0, -3)}y`);
  if (word.endsWith("es") && word.length > 3) variants.add(word.slice(0, -2));
  if (word.endsWith("s") && word.length > 2) variants.add(word.slice(0, -1));
  if (word.endsWith("ing") && word.length > 5) {
    variants.add(word.slice(0, -3));
    variants.add(`${word.slice(0, -3)}e`);
  }
  if (word.endsWith("ed") && word.length > 4) {
    variants.add(word.slice(0, -2));
    variants.add(word.slice(0, -1));
  }
  if (word.endsWith("ness") && word.length > 6) variants.add(word.slice(0, -4));
  if (word.endsWith("er") && word.length > 4) variants.add(word.slice(0, -2));
  return variants;
}

interface PairSide {
  pairIndex: number;
  side: 0 | 1;
}

const PAIR_LOOKUP: ReadonlyMap<string, PairSide[]> = (() => {
  const map = new Map<string, PairSide[]>();
  ANTITHESIS_CONTRAST_PAIRS.forEach((pair, pairIndex) => {
    pair.forEach((word, side) => {
      const entry = { pairIndex, side: side as 0 | 1 };
      const existing = map.get(word) ?? [];
      existing.push(entry);
      map.set(word, existing);
    });
  });
  return map;
})();

/** Pair sides present in a clause, keyed "pairIndex:side". */
function pairSidesIn(clause: RhetoricalClause): Map<string, PairSide> {
  const found = new Map<string, PairSide>();
  for (const word of clause.normalizedWords) {
    for (const variant of wordVariants(word)) {
      for (const entry of PAIR_LOOKUP.get(variant) ?? []) {
        found.set(`${entry.pairIndex}:${entry.side}`, entry);
      }
    }
  }
  return found;
}

function antithesisHits(
  clauses: readonly RhetoricalClause[],
): RhetoricHit[] {
  interface Candidate {
    clauses: RhetoricalClause[];
    markers: Set<string>;
  }
  const candidates = new Map<string, Candidate>();
  const add = (hitClauses: RhetoricalClause[], marker: string) => {
    const key = hitClauses.map((c) => c.index).join(",");
    const existing = candidates.get(key);
    if (existing) existing.markers.add(marker);
    else candidates.set(key, { clauses: hitClauses, markers: new Set([marker]) });
  };
  const pairLabel = (pairIndex: number) =>
    ANTITHESIS_CONTRAST_PAIRS[pairIndex].join(" / ");

  const sidesPerClause = clauses.map(pairSidesIn);

  // Both sides inside one clause.
  clauses.forEach((clause, i) => {
    const sides = sidesPerClause[i];
    for (const entry of sides.values()) {
      if (entry.side === 0 && sides.has(`${entry.pairIndex}:1`)) {
        add([clause], `contrast pair “${pairLabel(entry.pairIndex)}” in one clause`);
      }
    }
  });

  // One side in each of two successive clauses.
  for (let i = 0; i + 1 < clauses.length; i++) {
    const a = clauses[i];
    const b = clauses[i + 1];
    if (!areSuccessive(a, b)) continue;
    for (const entry of sidesPerClause[i].values()) {
      const other = entry.side === 0 ? 1 : 0;
      if (
        sidesPerClause[i + 1].has(`${entry.pairIndex}:${other}`) &&
        !sidesPerClause[i].has(`${entry.pairIndex}:${other}`)
      ) {
        add(
          [a, b],
          `contrast pair “${pairLabel(entry.pairIndex)}” across successive clauses`,
        );
      }
    }

    // Negation flip across a shared frame: one clause negated, its
    // parallel neighbour not ("I came to listen / I did not come to
    // lecture" shape, read from the frame, not the meaning).
    const aNegated = a.normalizedWords.some(isNegation);
    const bNegated = b.normalizedWords.some(isNegation);
    if (aNegated !== bNegated) {
      const opening = sharedOpening([a, b]);
      if (opening.length >= 1 || readParallelism(a, b).parallel) {
        add([a, b], "negation flip across successive clauses sharing a frame");
      }
    }
  }

  // Contrast constructions, read over each line's word stream so a
  // construction split by commas still counts as one shape.
  const clausesByLine = new Map<number, RhetoricalClause[]>();
  for (const clause of clauses) {
    const group = clausesByLine.get(clause.lineIndex) ?? [];
    group.push(clause);
    clausesByLine.set(clause.lineIndex, group);
  }
  const constructions: { name: string; first: string; second: string; maxGap: number }[] = [
    { name: "“not … but …” construction", first: "not", second: "but", maxGap: 10 },
    { name: "“either … or …” construction", first: "either", second: "or", maxGap: 12 },
    { name: "“neither … nor …” construction", first: "neither", second: "nor", maxGap: 12 },
  ];
  for (const lineClauses of clausesByLine.values()) {
    const stream: { word: string; clause: RhetoricalClause }[] = [];
    for (const clause of lineClauses) {
      for (const word of clause.normalizedWords) stream.push({ word, clause });
    }
    for (const construction of constructions) {
      const firstAt = stream.findIndex((s) => s.word === construction.first);
      if (firstAt < 0) continue;
      const secondAt = stream.findIndex(
        (s, i) =>
          i > firstAt &&
          i - firstAt <= construction.maxGap &&
          s.word === construction.second,
      );
      if (secondAt < 0) continue;
      const involved = [
        ...new Set(stream.slice(firstAt, secondAt + 1).map((s) => s.clause)),
      ];
      add(involved, construction.name);
    }
    const versusAt = stream.findIndex(
      (s) => s.word === "versus" || s.word === "vs",
    );
    if (versusAt > 0 && versusAt < stream.length - 1) {
      add([stream[versusAt].clause], "“versus” setting two terms against each other");
    }
  }

  // A contrast conjunction opening the second clause strengthens a
  // candidate already found; on its own "but" is too ordinary to flag.
  for (const candidate of candidates.values()) {
    if (candidate.clauses.length === 2) {
      const opener = candidate.clauses[1].normalizedWords[0];
      if (opener === "but" || opener === "yet" || opener === "however") {
        candidate.markers.add(`contrast conjunction “${opener}”`);
      }
    }
  }

  return [...candidates.values()].map((candidate) =>
    makeHit(
      "antithesis",
      candidate.clauses,
      [...candidate.markers],
      "Contrast markers sit side by side here. Classical rhetoric calls this shape antithesis when the ideas themselves oppose; the markers are observed, the opposition is the writer's reading.",
      "candidate",
    ),
  );
}

/** Antithesis markers (contrast pairs/constructions); always candidates. */
export function detectAntithesisMarkers(
  input: RhetoricTextInput,
): RhetoricHit[] {
  const lines = resolveLines(input);
  return antithesisHits(splitRhetoricalClauses(lines));
}

/* ------------------------------------------------------------------ */
/* Tricolon                                                            */
/* ------------------------------------------------------------------ */

function lengthPattern(counts: readonly number[]): TricolonLengthPattern {
  if (counts.every((c) => c === counts[0])) return "even";
  if (
    counts.every((c, i) => i === 0 || c >= counts[i - 1]) &&
    counts[counts.length - 1] > counts[0]
  ) {
    return "ascending";
  }
  if (
    counts.every((c, i) => i === 0 || c <= counts[i - 1]) &&
    counts[counts.length - 1] < counts[0]
  ) {
    return "descending";
  }
  return "mixed";
}

function patternPhrase(pattern: TricolonLengthPattern): string {
  switch (pattern) {
    case "even":
      return "the members match in length";
    case "ascending":
      return "the members grow in length, the ascending shape often heard as a build";
    case "descending":
      return "the members shrink in length, the descending shape often heard as a landing";
    case "mixed":
      return "the member lengths move unevenly";
  }
}

function tricolonHit(
  clauses: readonly RhetoricalClause[],
  evidence: string[],
  counts: number[],
  markers: string[],
  certainty: RhetoricCertainty,
): RhetoricHit {
  const pattern = lengthPattern(counts);
  const hit = makeHit(
    "tricolon",
    clauses,
    markers,
    `A series of exactly three members (word counts ${counts.join(", ")}); ${patternPhrase(pattern)}. Classical rhetoric calls this shape a tricolon.`,
    certainty,
    {
      memberCount: 3,
      memberWordCounts: counts,
      lengthPattern: pattern,
    },
  );
  hit.evidence = evidence;
  return hit;
}

function clauseTricolons(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  interface Candidate {
    run: RhetoricalClause[];
    markers: Set<string>;
    certainty: RhetoricCertainty;
  }
  const candidates = new Map<string, Candidate>();
  const add = (
    run: RhetoricalClause[],
    marker: string,
    certainty: RhetoricCertainty,
  ) => {
    // A run inside one line that continues with an "and/or" segment
    // is part of a longer series ("patience, courage, kindness, and
    // a spare key" is four members), not a tricolon to trim out.
    const lineIndex = run[0].lineIndex;
    if (run.every((c) => c.lineIndex === lineIndex)) {
      const before = clauses[run[0].index - 1];
      const after = clauses[run[run.length - 1].index + 1];
      const continues = (c: RhetoricalClause | undefined) =>
        c !== undefined &&
        c.lineIndex === lineIndex &&
        (c.normalizedWords[0] === "and" || c.normalizedWords[0] === "or");
      if (continues(before) || continues(after)) return;
    }
    const key = run.map((c) => c.index).join(",");
    const existing = candidates.get(key);
    if (existing) {
      existing.markers.add(marker);
      if (certainty === "observed") existing.certainty = "observed";
    } else {
      candidates.set(key, { run, markers: new Set([marker]), certainty });
    }
  };

  for (const { run } of parallelismRuns(clauses)) {
    if (run.length === 3) add(run, "three successive parallel clauses", "observed");
  }
  for (const run of anaphoraRuns(clauses)) {
    if (run.length === 3 && run.every((c) => c.normalizedWords.length >= 2)) {
      add(
        run,
        `three successive clauses opening on “${sharedOpening(run).join(" ")}”`,
        "observed",
      );
    }
  }
  // Same ending, similar length: the landing-repeat shape.
  const endingRuns = successiveRuns(clauses, (a, b) => {
    const aEnd = a.normalizedWords[a.normalizedWords.length - 1];
    const bEnd = b.normalizedWords[b.normalizedWords.length - 1];
    return (
      aEnd !== undefined &&
      aEnd === bEnd &&
      !WEAK_OPENERS.has(aEnd) &&
      Math.abs(a.normalizedWords.length - b.normalizedWords.length) <= 2 &&
      a.normalizedWords.length >= 3 &&
      b.normalizedWords.length >= 3
    );
  });
  for (const run of endingRuns) {
    if (run.length === 3) {
      const ending = run[0].normalizedWords[run[0].normalizedWords.length - 1];
      add(run, `three successive clauses ending on “${ending}”`, "observed");
    }
  }
  // Three one-word members in succession: a bare list shape.
  const oneWordRuns = successiveRuns(
    clauses,
    (a, b) => a.normalizedWords.length === 1 && b.normalizedWords.length === 1,
  );
  for (const run of oneWordRuns) {
    if (run.length === 3) {
      add(run, "three one-word members in succession", "candidate");
    }
  }

  return [...candidates.values()].map((candidate) =>
    tricolonHit(
      candidate.run,
      candidate.run.map((c) => c.text),
      candidate.run.map((c) => c.normalizedWords.length),
      [...candidate.markers],
      candidate.certainty,
    ),
  );
}

/**
 * Three-item comma lists inside one line. The first member may carry
 * a lead-in ("She brought patience, courage, and a spare key"); when
 * the first segment runs long against the other members, the member
 * is read from its end and the marker says so.
 */
function listTricolons(
  lines: readonly string[],
  clauses: readonly RhetoricalClause[],
  clauseHits: readonly RhetoricHit[],
): RhetoricHit[] {
  const hits: RhetoricHit[] = [];
  const clausesByLine = new Map<number, RhetoricalClause[]>();
  for (const clause of clauses) {
    const group = clausesByLine.get(clause.lineIndex) ?? [];
    group.push(clause);
    clausesByLine.set(clause.lineIndex, group);
  }

  lines.forEach((rawLine, lineIndex) => {
    if (rawLine.trim() === "" || isHeaderLine(rawLine)) return;
    // A clause-level tricolon already covering this line alone is the
    // same shape; do not report it twice.
    if (clauseHits.some((h) => h.lines.length === 1 && h.lines[0] === lineIndex)) {
      return;
    }
    const line = rawLine.trim().replace(/[.!?;:]+$/, "");
    const segments = line.split(",").map((s) => s.trim()).filter(Boolean);
    let items: string[] | null = null;
    let closingConjunction: string | null = null;

    if (segments.length === 3) {
      const last = /^(and|or)\s+(.+)$/i.exec(segments[2]);
      if (last) {
        closingConjunction = last[1].toLowerCase();
        items = [segments[0], segments[1], last[2].trim()];
      } else if (
        segments.every((s) => wordsOf(s).length >= 1 && wordsOf(s).length <= 4)
      ) {
        items = segments;
      }
    } else if (segments.length === 2) {
      const tail = /^(.+?)\s+(and|or)\s+(.+)$/i.exec(segments[1]);
      if (tail && wordsOf(tail[1]).length <= 5 && wordsOf(tail[3]).length <= 5) {
        closingConjunction = tail[2].toLowerCase();
        items = [segments[0], tail[1].trim(), tail[3].trim()];
      }
    }
    if (!items) return;

    const counts = items.map((item) => wordsOf(item).length);
    if (counts.some((c) => c === 0) || counts[1] > 6 || counts[2] > 6) return;

    const markers: string[] = [];
    let evidence = items;
    let memberCounts = counts;
    // Lead-in: first segment shaped like subject + verb and running
    // long against the second member. Read the member from its end,
    // at the second member's length.
    const firstNormalized = wordsOf(items[0]).map(normalizeRhetoricWord);
    const leadInShape =
      PRONOUNS.has(firstNormalized[0] ?? "") ||
      firstNormalized.some((word) => AUXILIARIES.has(word)) ||
      /(ed|ing)$/.test(firstNormalized[1] ?? "");
    if (leadInShape && counts[0] >= counts[1] + 2) {
      const firstWords = wordsOf(items[0]);
      const member = firstWords.slice(-counts[1]).join(" ");
      evidence = [member, items[1], items[2]];
      memberCounts = [counts[1], counts[1], counts[2]];
      markers.push("first member read from the end of a longer lead-in segment");
    }
    markers.unshift(
      closingConjunction
        ? `three-item list closing with “${closingConjunction}”`
        : "three-item comma list without a closing conjunction",
    );
    hits.push(
      tricolonHit(
        clausesByLine.get(lineIndex) ?? [],
        evidence,
        memberCounts,
        markers,
        closingConjunction ? "observed" : "candidate",
      ),
    );
  });
  return hits;
}

function tricolonHits(
  clauses: readonly RhetoricalClause[],
  lines: readonly string[],
): RhetoricHit[] {
  const fromClauses = clauseTricolons(clauses);
  return [...fromClauses, ...listTricolons(lines, clauses, fromClauses)];
}

/** Tricolons: exactly-three series, as clauses or as a closing list. */
export function detectTricolon(input: RhetoricTextInput): RhetoricHit[] {
  const lines = resolveLines(input);
  return tricolonHits(splitRhetoricalClauses(lines), lines);
}

/* ------------------------------------------------------------------ */
/* Rhetorical-question candidates                                      */
/* ------------------------------------------------------------------ */

/** Set phrases whose questions conventionally seek no answer. */
export const RHETORICAL_QUESTION_PHRASES: readonly string[] = [
  "who cares", "who knows", "what's the point", "what is the point",
  "why bother", "how many times", "what good is", "can't you see",
  "do you really", "is there anyone", "who would have thought",
  "what difference does it make", "how could you", "why would you",
  "who are you to", "what do you expect",
];

const NEGATIVE_INTERROGATIVE_OPENERS: ReadonlySet<string> = new Set([
  "isn't", "aren't", "don't", "doesn't", "didn't", "can't", "couldn't",
  "won't", "wouldn't", "shouldn't", "haven't", "hasn't", "wasn't", "weren't",
]);

const ANSWER_STARTERS: ReadonlySet<string> = new Set([
  "no", "never", "nothing", "nobody", "nowhere", "none", "because",
]);

function questionMarkers(clause: RhetoricalClause): string[] {
  const markers: string[] = [];
  const joined = clause.normalizedWords.join(" ");
  for (const phrase of RHETORICAL_QUESTION_PHRASES) {
    if (joined.includes(phrase)) {
      markers.push(`set phrase “${phrase} …?”`);
    }
  }
  const first = clause.normalizedWords[0] ?? "";
  if (NEGATIVE_INTERROGATIVE_OPENERS.has(first)) {
    markers.push(`negative interrogative opening “${first} …?”`);
  }
  if (/\bright$/.test(joined) || joined.endsWith("isn't it") || joined.endsWith("don't you think")) {
    markers.push("tag question ending");
  }
  return markers;
}

function rhetoricalQuestionHits(
  clauses: readonly RhetoricalClause[],
): RhetoricHit[] {
  const hits: RhetoricHit[] = [];
  const description =
    "A question carrying markers of the rhetorical shape — asked for effect rather than for an answer the speaker lacks. Intent is not in the text, so this is a candidate for the writer to confirm.";

  const selfAnswerAfter = (
    clause: RhetoricalClause,
  ): RhetoricalClause | null => {
    const next = clauses[clause.index + 1];
    if (!next || next.isQuestion || !areSuccessive(clause, next)) return null;
    const first = next.normalizedWords[0] ?? "";
    return ANSWER_STARTERS.has(first) ? next : null;
  };

  const questionRuns = successiveRuns(clauses, (a, b) => a.isQuestion && b.isQuestion)
    .filter((run) => run.every((c) => c.isQuestion));
  const inSeries = new Set<number>();
  for (const run of questionRuns) {
    run.forEach((c) => inSeries.add(c.index));
    const markers = [
      `question series (${run.length} questions in succession)`,
      ...run.flatMap(questionMarkers),
    ];
    const answer = selfAnswerAfter(run[run.length - 1]);
    const hitClauses = answer ? [...run, answer] : run;
    if (answer) markers.push("the next clause answers in answer-shaped words");
    hits.push(
      makeHit("rhetorical-question", hitClauses, [...new Set(markers)], description, "candidate"),
    );
  }

  for (const clause of clauses) {
    if (!clause.isQuestion || inSeries.has(clause.index)) continue;
    const markers = questionMarkers(clause);
    const answer = selfAnswerAfter(clause);
    if (answer) markers.push("the next clause answers in answer-shaped words");
    if (markers.length === 0) continue; // a plain question: counted, not flagged
    // A tag question's evidence is the statement it tags, too.
    const tagged = clauses[clause.index - 1];
    const lead =
      markers.includes("tag question ending") &&
      tagged &&
      !tagged.isQuestion &&
      tagged.lineIndex === clause.lineIndex
        ? [tagged]
        : [];
    hits.push(
      makeHit(
        "rhetorical-question",
        [...lead, clause, ...(answer ? [answer] : [])],
        markers,
        description,
        "candidate",
      ),
    );
  }
  return hits;
}

/** Rhetorical-question candidates, by marker; plain questions are not flagged. */
export function detectRhetoricalQuestions(
  input: RhetoricTextInput,
): RhetoricHit[] {
  return rhetoricalQuestionHits(splitRhetoricalClauses(input));
}

/* ------------------------------------------------------------------ */
/* Wave 11 figures: repetition and arrangement schemes                 */
/* ------------------------------------------------------------------ */

/** Content word by the skeleton classes: not pronoun/article/preposition/auxiliary/conjunction/negation. */
function isContentWord(word: string): boolean {
  return wordClass(word).startsWith("content");
}

/** Longest word-for-word ending shared by every clause in the run. */
function sharedEnding(clauses: readonly RhetoricalClause[]): string[] {
  const first = clauses[0]?.normalizedWords ?? [];
  let length = first.length;
  for (const clause of clauses.slice(1)) {
    let i = 0;
    while (
      i < length &&
      i < clause.normalizedWords.length &&
      clause.normalizedWords[clause.normalizedWords.length - 1 - i] ===
        first[first.length - 1 - i]
    ) {
      i++;
    }
    length = i;
  }
  return first.slice(first.length - length);
}

function groupClausesByLine(
  clauses: readonly RhetoricalClause[],
): Map<number, RhetoricalClause[]> {
  const byLine = new Map<number, RhetoricalClause[]>();
  for (const clause of clauses) {
    const group = byLine.get(clause.lineIndex) ?? [];
    group.push(clause);
    byLine.set(clause.lineIndex, group);
  }
  return byLine;
}

/* Epistrophe: anaphora's mirror at the clause ending. */

function epistropheHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  const runs = successiveRuns(clauses, (a, b) => {
    const aEnd = a.normalizedWords[a.normalizedWords.length - 1];
    const bEnd = b.normalizedWords[b.normalizedWords.length - 1];
    return (
      aEnd !== undefined &&
      aEnd === bEnd &&
      a.normalizedWords.length >= 2 &&
      b.normalizedWords.length >= 2
    );
  }).filter((run) => {
    const ending = sharedEnding(run);
    // A shared ending of bare function words ("… to it / … to it")
    // needs three in a row before it reads as a landing.
    return run.length >= 3 || ending.some(isContentWord);
  });
  return runs.map((run) => {
    const ending = sharedEnding(run);
    return makeHit(
      "epistrophe",
      run,
      [
        `repeated ending “${ending.join(" ")}” across ${run.length} successive clauses`,
      ],
      `Successive clauses land on “${ending.join(" ")}” while their openings change — the repeated landing classical rhetoric calls epistrophe.`,
      "observed",
    );
  });
}

/**
 * Epistrophe across successive clauses. Named apart from the prosody
 * analyzer's line-ending detectEpistrophe, the same way anaphora is.
 */
export function detectRhetoricalEpistrophe(
  input: RhetoricTextInput,
): RhetoricHit[] {
  return epistropheHits(splitRhetoricalClauses(input));
}

/* Symploce: opening and ending both fixed, middle changing. */

function symploceHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  const runs = successiveRuns(clauses, (a, b) => {
    const aWords = a.normalizedWords;
    const bWords = b.normalizedWords;
    return (
      aWords.length >= 3 &&
      bWords.length >= 3 &&
      aWords[0] === bWords[0] &&
      aWords[aWords.length - 1] === bWords[bWords.length - 1] &&
      aWords[0] !== aWords[aWords.length - 1]
    );
  }).filter((run) => {
    // Identical clauses are full repetition, already named by the
    // anaphora reading; symploce needs a changing middle somewhere.
    const allIdentical = run.every(
      (c) => c.normalizedWords.join(" ") === run[0].normalizedWords.join(" "),
    );
    if (allIdentical) return false;
    const opening = sharedOpening(run);
    const ending = sharedEnding(run);
    return (
      opening.length >= 2 ||
      ending.length >= 2 ||
      run.length >= 3 ||
      isContentWord(opening[0] ?? "") ||
      isContentWord(ending[ending.length - 1] ?? "")
    );
  });
  return runs.map((run) => {
    const opening = sharedOpening(run);
    const ending = sharedEnding(run);
    return makeHit(
      "symploce",
      run,
      [
        `shared opening “${opening.join(" ")}” and shared ending “${ending.join(" ")}” across ${run.length} successive clauses`,
      ],
      `Successive clauses open on “${opening.join(" ")}” and land on “${ending.join(" ")}” with the middle changing — anaphora and epistrophe woven together, the shape classical rhetoric calls symploce.`,
      "observed",
    );
  });
}

/** Symploce: successive clauses sharing both opening and ending. */
export function detectSymploce(input: RhetoricTextInput): RhetoricHit[] {
  return symploceHits(splitRhetoricalClauses(input));
}

/* Anadiplosis: the ending word handed to the next opening. */

/** Longest phrase (1–3 words) ending `a` and opening `b`, or null. */
function handoverPhrase(
  a: RhetoricalClause,
  b: RhetoricalClause,
): string[] | null {
  const aWords = a.normalizedWords;
  const bWords = b.normalizedWords;
  for (let length = Math.min(3, aWords.length - 1, bWords.length - 1); length >= 1; length--) {
    const phrase = aWords.slice(aWords.length - length);
    if (
      phrase.every((word, i) => word === bWords[i]) &&
      phrase.some(isContentWord)
    ) {
      return phrase;
    }
  }
  return null;
}

function anadiplosisHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  const hits: RhetoricHit[] = [];
  let chain: RhetoricalClause[] = [];
  let handovers: string[] = [];
  const flush = () => {
    if (chain.length >= 2) {
      hits.push(
        makeHit(
          "anadiplosis",
          chain,
          handovers.map((word) => `“${word}” ends one clause and opens the next`),
          `Each clause hands its ending word to the next clause's opening (${handovers.join(" → ")}) — the hinge shape classical rhetoric calls anadiplosis.`,
          "observed",
        ),
      );
    }
    chain = [];
    handovers = [];
  };
  for (let i = 0; i + 1 < clauses.length; i++) {
    const a = clauses[i];
    const b = clauses[i + 1];
    const phrase = areSuccessive(a, b) ? handoverPhrase(a, b) : null;
    if (phrase) {
      if (chain.length === 0) chain = [a];
      chain.push(b);
      handovers.push(phrase.join(" "));
    } else {
      flush();
    }
  }
  flush();
  return hits;
}

/** Anadiplosis chains: ending word or phrase opening the next clause. */
export function detectAnadiplosis(input: RhetoricTextInput): RhetoricHit[] {
  return anadiplosisHits(splitRhetoricalClauses(input));
}

/* Epanalepsis: one clause closing its own circle. */

function epanalepsisHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  const hits: RhetoricHit[] = [];
  for (const clause of clauses) {
    const words = clause.normalizedWords;
    if (words.length < 3) continue;
    // Longest opening phrase returning as the ending, leaving at
    // least one word between the two occurrences.
    let frame: string[] | null = null;
    for (let length = Math.floor((words.length - 1) / 2); length >= 1; length--) {
      const opening = words.slice(0, length);
      const ending = words.slice(words.length - length);
      if (
        opening.every((word, i) => word === ending[i]) &&
        opening.some(isContentWord)
      ) {
        frame = opening;
        break;
      }
    }
    if (!frame) continue;
    hits.push(
      makeHit(
        "epanalepsis",
        [clause],
        [`the clause opens and ends on “${frame.join(" ")}”`],
        `The clause ends where it began, on “${frame.join(" ")}” — the circle-closing shape classical rhetoric calls epanalepsis.`,
        "observed",
      ),
    );
  }
  return hits;
}

/** Epanalepsis: a clause ending on its own opening word or phrase. */
export function detectEpanalepsis(input: RhetoricTextInput): RhetoricHit[] {
  return epanalepsisHits(splitRhetoricalClauses(input));
}

/* Epizeuxis: immediate repetition inside one line. */

/** Function-shaped words whose immediate repetition is the classical shape. */
const EPIZEUXIS_KEPT_WORDS: ReadonlySet<string> = new Set([
  "no", "never", "yes", "oh", "o", "please", "very",
]);

function epizeuxisHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  const hits: RhetoricHit[] = [];
  for (const lineClauses of groupClausesByLine(clauses).values()) {
    const stream: { word: string; clause: RhetoricalClause }[] = [];
    for (const clause of lineClauses) {
      for (const word of clause.normalizedWords) stream.push({ word, clause });
    }
    let i = 0;
    while (i < stream.length) {
      // Two-word phrase repeated back to back ("hold on, hold on").
      if (
        i + 3 < stream.length &&
        stream[i].word === stream[i + 2].word &&
        stream[i + 1].word === stream[i + 3].word &&
        stream[i].word !== stream[i + 1].word &&
        (isContentWord(stream[i].word) || isContentWord(stream[i + 1].word))
      ) {
        const involved = [
          ...new Set(stream.slice(i, i + 4).map((s) => s.clause)),
        ];
        const phrase = `${stream[i].word} ${stream[i + 1].word}`;
        hits.push(
          makeHit(
            "epizeuxis",
            involved,
            [`“${phrase}” repeated immediately`],
            `“${phrase}” is said twice with nothing between — immediate repetition, the shape classical rhetoric calls epizeuxis.`,
            "observed",
          ),
        );
        i += 4;
        continue;
      }
      // One word repeated in a row ("alone, alone, alone").
      let j = i + 1;
      while (j < stream.length && stream[j].word === stream[i].word) j++;
      const word = stream[i].word;
      if (
        j - i >= 2 &&
        (isContentWord(word) || EPIZEUXIS_KEPT_WORDS.has(word))
      ) {
        const involved = [...new Set(stream.slice(i, j).map((s) => s.clause))];
        hits.push(
          makeHit(
            "epizeuxis",
            involved,
            [`“${word}” repeated ${j - i} times immediately`],
            `“${word}” is repeated ${j - i} times with nothing between — immediate repetition, the shape classical rhetoric calls epizeuxis.`,
            "observed",
          ),
        );
      }
      i = Math.max(j, i + 1);
    }
  }
  return hits;
}

/** Epizeuxis: a word or two-word phrase repeated immediately in a line. */
export function detectEpizeuxis(input: RhetoricTextInput): RhetoricHit[] {
  return epizeuxisHits(splitRhetoricalClauses(input));
}

/* Antimetabole: two content words returning in reverse order. */

function antimetaboleHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  const hits: RhetoricHit[] = [];
  for (let i = 0; i + 1 < clauses.length; i++) {
    const a = clauses[i];
    const b = clauses[i + 1];
    if (!areSuccessive(a, b)) continue;
    if (a.normalizedWords.length < 3 || b.normalizedWords.length < 3) continue;
    if (a.normalizedWords.join(" ") === b.normalizedWords.join(" ")) continue;
    // First reversed content-word pair, scanning A's positions in
    // order so the reading is deterministic.
    let pair: [string, string] | null = null;
    outer: for (let x = 0; x < a.normalizedWords.length; x++) {
      const first = a.normalizedWords[x];
      if (!isContentWord(first) || first.length < 3) continue;
      const firstInB = b.normalizedWords.indexOf(first);
      if (firstInB < 0) continue;
      for (let y = x + 1; y < a.normalizedWords.length; y++) {
        const second = a.normalizedWords[y];
        if (second === first || !isContentWord(second) || second.length < 3) {
          continue;
        }
        const secondInB = b.normalizedWords.indexOf(second);
        if (secondInB >= 0 && secondInB < firstInB) {
          pair = [first, second];
          break outer;
        }
      }
    }
    if (!pair) continue;
    hits.push(
      makeHit(
        "antimetabole",
        [a, b],
        [`“${pair[0]} … ${pair[1]}” returns as “${pair[1]} … ${pair[0]}”`],
        `“${pair[0]}” and “${pair[1]}” return in reverse order in the next clause. Classical rhetoric calls this mirror antimetabole when the reversal carries the meaning; the reversed words are observed, the mirror's weight is the writer's reading.`,
        "candidate",
      ),
    );
  }
  return hits;
}

/** Antimetabole candidates: exact content words reversed across clauses. */
export function detectAntimetabole(input: RhetoricTextInput): RhetoricHit[] {
  return antimetaboleHits(splitRhetoricalClauses(input));
}

/* Polysyndeton and asyndeton: conjunctions everywhere, or nowhere. */

const SERIES_CONJUNCTIONS: readonly string[] = ["and", "or", "nor"];

function polysyndetonHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  interface Candidate {
    clauses: RhetoricalClause[];
    markers: Set<string>;
  }
  const candidates = new Map<string, Candidate>();
  const add = (hitClauses: RhetoricalClause[], marker: string) => {
    const key = hitClauses.map((c) => c.index).join(",");
    const existing = candidates.get(key);
    if (existing) existing.markers.add(marker);
    else candidates.set(key, { clauses: hitClauses, markers: new Set([marker]) });
  };

  for (const lineClauses of groupClausesByLine(clauses).values()) {
    const stream = lineClauses.flatMap((c) => c.normalizedWords);
    for (const conjunction of SERIES_CONJUNCTIONS) {
      const positions = stream
        .map((word, index) => (word === conjunction ? index : -1))
        .filter((index) => index >= 0);
      if (positions.length >= 3) {
        add(
          lineClauses,
          `“${conjunction}” ${positions.length} times in one line`,
        );
      } else if (positions.length === 2) {
        // Two conjunctions is the figure in a short list-shaped line
        // ("faith and hope and love"); in a long sentence it is
        // ordinary grammar and is left unreported.
        const segments = [
          stream.slice(0, positions[0]),
          stream.slice(positions[0] + 1, positions[1]),
          stream.slice(positions[1] + 1),
        ];
        if (
          stream.length <= 9 &&
          segments.every((segment) => segment.length >= 1 && segment.length <= 3)
        ) {
          add(lineClauses, `“${conjunction}” between every member of a short series`);
        }
      }
    }
  }

  // Three successive clauses each opening on the same conjunction.
  for (const conjunction of SERIES_CONJUNCTIONS) {
    const runs = successiveRuns(
      clauses,
      (a, b) =>
        a.normalizedWords[0] === conjunction &&
        b.normalizedWords[0] === conjunction,
    );
    for (const run of runs) {
      if (run.length >= 3) {
        add(run, `${run.length} successive clauses opening on “${conjunction}”`);
      }
    }
  }

  return [...candidates.values()].map((candidate) =>
    makeHit(
      "polysyndeton",
      candidate.clauses,
      [...candidate.markers],
      "Conjunctions stand between the members of this series rather than only before the last — the accumulated beat classical rhetoric calls polysyndeton.",
      "observed",
    ),
  );
}

/** Polysyndeton: conjunctions between every member of a series. */
export function detectPolysyndeton(input: RhetoricTextInput): RhetoricHit[] {
  return polysyndetonHits(splitRhetoricalClauses(input));
}

function asyndetonHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  const hits: RhetoricHit[] = [];
  for (const lineClauses of groupClausesByLine(clauses).values()) {
    if (lineClauses.length < 3) continue;
    const joinedByCommas = lineClauses
      .slice(0, -1)
      .every((c) => c.separatorAfter === "," || c.separatorAfter === ";");
    if (!joinedByCommas) continue;
    const stream = lineClauses.flatMap((c) => c.normalizedWords);
    if (stream.some((word) => SERIES_CONJUNCTIONS.includes(word))) continue;
    const counts = lineClauses.map((c) => c.normalizedWords.length);
    // List-shaped segments: short and of similar length. Longer or
    // uneven comma work is ordinary sentence punctuation here.
    if (counts.some((count) => count > 5)) continue;
    if (Math.max(...counts) - Math.min(...counts) > 3) continue;
    hits.push(
      makeHit(
        "asyndeton",
        lineClauses,
        [
          `${lineClauses.length} comma-separated members with no conjunction in the line`,
        ],
        `A series of ${lineClauses.length} members stands with the conjunctions left out. Classical rhetoric calls this asyndeton when the omission is the design; appositives wear the same commas, so this is a candidate for the writer to confirm.`,
        "candidate",
      ),
    );
  }
  return hits;
}

/** Asyndeton candidates: comma series carrying no conjunction. */
export function detectAsyndeton(input: RhetoricTextInput): RhetoricHit[] {
  return asyndetonHits(splitRhetoricalClauses(input));
}

/* ------------------------------------------------------------------ */
/* Wave 11 figures: word-order and meaning-turning candidates          */
/* ------------------------------------------------------------------ */

const INVERSION_OPENERS: ReadonlySet<string> = new Set([
  "never", "rarely", "seldom", "hardly", "scarcely", "little", "nowhere",
]);
const SUBJECT_PRONOUNS: ReadonlySet<string> = new Set([
  "i", "we", "you", "he", "she", "they", "it",
]);
const DIRECTIONAL_PREPOSITIONS: ReadonlySet<string> = new Set([
  "into", "onto", "through", "across", "beyond", "behind", "beneath",
  "above", "below", "down", "up", "out", "off", "away", "over", "under",
]);

function hyperbatonHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  const hits: RhetoricHit[] = [];
  for (const clause of clauses) {
    const words = clause.normalizedWords;
    if (words.length < 3) continue;
    const markers: string[] = [];

    // Negative-adverb inversion: "never have I …", "only then did we …".
    if (
      INVERSION_OPENERS.has(words[0]) &&
      AUXILIARIES.has(words[1] ?? "") &&
      SUBJECT_PRONOUNS.has(words[2] ?? "")
    ) {
      markers.push(`inversion after “${words[0]}” (“${words[0]} ${words[1]} ${words[2]} …”)`);
    }
    if (
      words[0] === "only" &&
      AUXILIARIES.has(words[2] ?? "") &&
      SUBJECT_PRONOUNS.has(words[3] ?? "")
    ) {
      markers.push(`inversion after “only ${words[1]}” (“only ${words[1]} ${words[2]} ${words[3]} …”)`);
    }

    // Fronted directional phrase before the subject:
    // "through the long gate she walked".
    if (DIRECTIONAL_PREPOSITIONS.has(words[0])) {
      const subjectAt = words.findIndex(
        (word, index) => index >= 3 && index <= 6 && SUBJECT_PRONOUNS.has(word),
      );
      if (
        subjectAt > 0 &&
        subjectAt < words.length - 1 &&
        words.slice(1, subjectAt).some((word) => ARTICLES.has(word))
      ) {
        markers.push(
          `fronted phrase “${words.slice(0, subjectAt).join(" ")}” before the subject “${words[subjectAt]}”`,
        );
      }
    }

    // Fronted demonstrative before the subject: "this I know".
    if (
      (words[0] === "this" || words[0] === "that" || words[0] === "these" || words[0] === "those") &&
      SUBJECT_PRONOUNS.has(words[1] ?? "")
    ) {
      markers.push(`fronted “${words[0]}” before the subject “${words[1]}”`);
    }

    if (markers.length === 0) continue;
    hits.push(
      makeHit(
        "hyperbaton",
        [clause],
        markers,
        "The word order is displaced from its ordinary arrangement, putting emphasis where the displacement lands. Classical rhetoric calls this hyperbaton; fronting can also be ordinary in a writer's variety, so this is a candidate to confirm.",
        "candidate",
      ),
    );
  }
  return hits;
}

/** Hyperbaton candidates, from fronting and inversion markers. */
export function detectHyperbaton(input: RhetoricTextInput): RhetoricHit[] {
  return hyperbatonHits(splitRhetoricalClauses(input));
}

function apostropheHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  const hits: RhetoricHit[] = [];
  for (const clause of clauses) {
    const words = clause.normalizedWords;
    if (words.length < 2) continue;
    if (words[0] !== "o" && words[0] !== "oh") continue;
    const addressed = words[1];
    if (!isContentWord(addressed)) continue;
    hits.push(
      makeHit(
        "apostrophe",
        [clause],
        [`vocative opening “${words[0]} ${addressed} …”`],
        `The clause turns to address “${addressed}” directly. Classical rhetoric calls this apostrophe when the one addressed is absent, dead, or not human; who or what “${addressed}” is here is the writer's knowledge, so this is a candidate.`,
        "candidate",
      ),
    );
  }
  return hits;
}

/** Apostrophe candidates: vocative "O / Oh …" openings. */
export function detectApostrophe(input: RhetoricTextInput): RhetoricHit[] {
  return apostropheHits(splitRhetoricalClauses(input));
}

/** "as … as" frames that are set idioms, not comparisons. */
const AS_AS_IDIOMS: ReadonlySet<string> = new Set([
  "soon", "well", "long", "far", "much", "many", "good", "early",
]);
/** Verb-shaped words that can stand before a simile's "like". */
const LIKE_LEAD_VERBS: ReadonlySet<string> = new Set([
  "seems", "seem", "feels", "feel", "sounds", "sound", "looks", "look",
  "tastes", "taste", "smells", "smell", "shines", "burns", "moves",
  "move", "stands", "stand", "falls", "fall", "rises", "rise",
]);

function simileHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  const hits: RhetoricHit[] = [];
  for (const clause of clauses) {
    const words = clause.normalizedWords;
    const markers: string[] = [];
    for (let i = 0; i < words.length; i++) {
      if (words[i] === "like" && i > 0 && i + 1 < words.length) {
        const before = words[i - 1];
        const after = words[i + 1];
        const comparisonShape =
          ARTICLES.has(after) ||
          after === "my" || after === "your" || after === "his" ||
          after === "her" || after === "our" || after === "their";
        const verbShapedBefore =
          wordClass(before) === "content-ed" ||
          wordClass(before) === "content-ing" ||
          wordClass(before) === "content-ly" ||
          AUXILIARIES.has(before) ||
          LIKE_LEAD_VERBS.has(before);
        if (comparisonShape && verbShapedBefore) {
          markers.push(`“like ${after} …” comparison`);
        }
      }
      if (
        words[i] === "as" &&
        i + 2 < words.length &&
        words[i + 2] === "as" &&
        isContentWord(words[i + 1]) &&
        !AS_AS_IDIOMS.has(words[i + 1])
      ) {
        markers.push(`“as ${words[i + 1]} as …” comparison`);
      }
      if (
        words[i] === "as" &&
        (words[i + 1] === "if" || words[i + 1] === "though")
      ) {
        markers.push(`“as ${words[i + 1]} …” comparison clause`);
      }
    }
    if (markers.length === 0) continue;
    hits.push(
      makeHit(
        "simile",
        [clause],
        [...new Set(markers)],
        "A comparison is stated outright here. Classical rhetoric calls this a simile when one thing borrows another's likeness; a literal comparison carries the same markers, so this is a candidate for the writer to confirm.",
        "candidate",
      ),
    );
  }
  return hits;
}

/** Simile candidates: "like …", "as … as", and "as if/though" markers. */
export function detectSimile(input: RhetoricTextInput): RhetoricHit[] {
  return simileHits(splitRhetoricalClauses(input));
}

/**
 * Curated personification tables: non-human subjects and the human
 * actions or body words that, set against them, mark the trope.
 * A starting vocabulary in the same spirit as the contrast-pair
 * table — content words only, original selection.
 */
export const PERSONIFICATION_SUBJECTS: readonly string[] = [
  "wind", "night", "moon", "sun", "sea", "ocean", "river", "storm",
  "rain", "silence", "darkness", "shadow", "time", "death", "city",
  "road", "house", "door", "sky", "earth", "fire", "winter", "summer",
  "morning", "evening", "grief", "sorrow", "hope", "fear", "hunger",
  "stone", "tree", "mountain", "valley", "harbor", "street", "room",
  "wall", "clock", "train", "ship", "garden", "field", "forest",
];

export const PERSONIFICATION_HUMAN_VERBS: readonly string[] = [
  "whisper", "watch", "wait", "sleep", "wake", "weep", "cry", "laugh",
  "sing", "dance", "knock", "call", "speak", "listen", "remember",
  "forget", "dream", "breathe", "sigh", "smile", "frown", "reach",
  "steal", "kiss", "embrace", "wander", "hide", "follow", "answer",
  "ask", "beg", "promise", "refuse", "forgive", "accuse", "confess",
  "mourn", "celebrate", "gossip", "complain", "boast", "pray",
];

export const PERSONIFICATION_BODY_WORDS: readonly string[] = [
  "voice", "hands", "hand", "eyes", "eye", "heart", "breath", "arms",
  "arm", "face", "mouth", "fingers", "shoulders", "teeth", "tongue",
];

export const PERSONIFICATION_PROVENANCE: Provenance = ORIGINAL_PROVENANCE;

const PERSONIFICATION_SUBJECT_SET: ReadonlySet<string> = new Set(
  PERSONIFICATION_SUBJECTS,
);
const PERSONIFICATION_VERB_SET: ReadonlySet<string> = new Set(
  PERSONIFICATION_HUMAN_VERBS,
);
const PERSONIFICATION_BODY_SET: ReadonlySet<string> = new Set(
  PERSONIFICATION_BODY_WORDS,
);

function personificationHits(
  clauses: readonly RhetoricalClause[],
): RhetoricHit[] {
  const hits: RhetoricHit[] = [];
  for (const clause of clauses) {
    const words = clause.normalizedWords;
    const markers: string[] = [];
    for (let i = 0; i + 1 < words.length; i++) {
      const subjectVariants = wordVariants(words[i]);
      const subject = [...subjectVariants].find((variant) =>
        PERSONIFICATION_SUBJECT_SET.has(variant),
      );
      if (!subject) continue;
      // Subject + human verb, allowing one adverb between
      // ("the night quietly watched") or an auxiliary before an
      // -ing form ("the wind was whispering").
      let verbAt = i + 1;
      if (wordClass(words[verbAt]) === "content-ly" && verbAt + 1 < words.length) {
        verbAt++;
      }
      if (AUXILIARIES.has(words[verbAt]) && verbAt + 1 < words.length) {
        verbAt++;
      }
      const verb = [...wordVariants(words[verbAt])].find((variant) =>
        PERSONIFICATION_VERB_SET.has(variant),
      );
      if (verb) {
        markers.push(`“${subject}” with the human action “${words[verbAt]}”`);
        continue;
      }
      if (PERSONIFICATION_BODY_SET.has(words[i + 1])) {
        markers.push(`“${subject}” with a body word, “${words[i + 1]}”`);
      }
    }
    if (markers.length === 0) continue;
    hits.push(
      makeHit(
        "personification",
        [clause],
        [...new Set(markers)],
        "A non-human subject carries a human action or body here. Classical rhetoric calls this personification (prosopopoeia); in a world where the subject really acts, the same words are plain report, so this is a candidate for the writer to confirm.",
        "candidate",
      ),
    );
  }
  return hits;
}

/** Personification candidates, from the subject/verb/body tables. */
export function detectPersonification(
  input: RhetoricTextInput,
): RhetoricHit[] {
  return personificationHits(splitRhetoricalClauses(input));
}

/** Set understatement phrases read as litotes markers. */
export const LITOTES_PHRASES: readonly string[] = [
  "not bad", "not a bad", "not half bad", "no small", "no mean",
  "not without", "not unlike", "no ordinary", "not unwelcome",
];

const LITOTES_NEGATIONS: ReadonlySet<string> = new Set(["not", "no", "never"]);
const NEGATIVE_PREFIX = /^(un|in|im|ir|dis)[a-z]{4,}$/;

function litotesHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  const hits: RhetoricHit[] = [];
  for (const clause of clauses) {
    const words = clause.normalizedWords;
    const joined = words.join(" ");
    const markers: string[] = [];
    for (const phrase of LITOTES_PHRASES) {
      if (joined.includes(phrase)) {
        markers.push(`understatement phrase “${phrase}”`);
      }
    }
    for (let i = 0; i + 1 < words.length; i++) {
      if (
        LITOTES_NEGATIONS.has(words[i]) &&
        NEGATIVE_PREFIX.test(words[i + 1]) &&
        !markers.some((marker) => marker.includes(words[i + 1]))
      ) {
        markers.push(
          `negation against a negative-formed word: “${words[i]} ${words[i + 1]}”`,
        );
      }
    }
    if (markers.length === 0) continue;
    hits.push(
      makeHit(
        "litotes",
        [clause],
        [...new Set(markers)],
        "A contrary is negated here, affirming by understatement. Classical rhetoric calls this litotes when the understatement is the design; careful precision wears the same words, so this is a candidate for the writer to confirm.",
        "candidate",
      ),
    );
  }
  return hits;
}

/** Litotes candidates: negated contraries and understatement phrases. */
export function detectLitotes(input: RhetoricTextInput): RhetoricHit[] {
  return litotesHits(splitRhetoricalClauses(input));
}

/** Set contradictory phrases read as oxymoron markers. */
export const OXYMORON_PHRASES: readonly string[] = [
  "deafening silence", "silent scream", "cruel kindness", "open secret",
  "alone together", "cold fire", "burning ice", "sweet sorrow",
  "bitter sweet", "bittersweet", "living death", "dark light",
  "gentle violence", "quiet thunder", "frozen fire",
];

/** Contrast-pair sides one word can carry, via spelling variants. */
function pairSidesForWord(word: string): PairSide[] {
  const found: PairSide[] = [];
  for (const variant of wordVariants(word)) {
    found.push(...(PAIR_LOOKUP.get(variant) ?? []));
  }
  return found;
}

function oxymoronHits(clauses: readonly RhetoricalClause[]): RhetoricHit[] {
  const hits: RhetoricHit[] = [];
  for (const clause of clauses) {
    const words = clause.normalizedWords;
    const joined = words.join(" ");
    const markers: string[] = [];
    for (const phrase of OXYMORON_PHRASES) {
      if (joined.includes(phrase)) {
        markers.push(`contradictory phrase “${phrase}”`);
      }
    }
    for (let i = 0; i + 1 < words.length; i++) {
      const left = pairSidesForWord(words[i]);
      const right = pairSidesForWord(words[i + 1]);
      const opposed = left.some((entry) =>
        right.some(
          (other) =>
            other.pairIndex === entry.pairIndex && other.side !== entry.side,
        ),
      );
      if (
        opposed &&
        !markers.some((marker) =>
          marker.includes(`${words[i]} ${words[i + 1]}`),
        )
      ) {
        markers.push(
          `adjacent contraries “${words[i]} ${words[i + 1]}”`,
        );
      }
    }
    if (markers.length === 0) continue;
    hits.push(
      makeHit(
        "oxymoron",
        [clause],
        [...new Set(markers)],
        "Contradictory terms stand directly against each other here. Classical rhetoric calls this an oxymoron when the contradiction is the meaning; the adjacency is observed, the contradiction is the writer's reading, so this is a candidate.",
        "candidate",
      ),
    );
  }
  return hits;
}

/** Oxymoron candidates: adjacent contraries and set phrases. */
export function detectOxymoron(input: RhetoricTextInput): RhetoricHit[] {
  return oxymoronHits(splitRhetoricalClauses(input));
}

function aposiopesisHits(
  clauses: readonly RhetoricalClause[],
  lines: readonly string[],
): RhetoricHit[] {
  const hits: RhetoricHit[] = [];
  const byLine = groupClausesByLine(clauses);
  for (const [lineIndex, lineClauses] of byLine) {
    const last = lineClauses[lineClauses.length - 1];
    const rawLine = (lines[lineIndex] ?? "").trimEnd();
    const closing = last.separatorAfter;
    const breaksOff =
      closing === "…" ||
      closing === "..." ||
      closing === "—" ||
      closing === "–" ||
      rawLine.endsWith("--");
    if (!breaksOff) continue;
    const mark = rawLine.endsWith("--") && closing === null ? "--" : closing;
    hits.push(
      makeHit(
        "aposiopesis",
        [last],
        [`the line breaks off on “${mark}”`],
        "The line ends unfinished, trailing or cut on its closing mark. Classical rhetoric calls this aposiopesis when the breaking-off is the design; an omitted quotation or a pause wears the same mark, so this is a candidate for the writer to confirm.",
        "candidate",
      ),
    );
  }
  return hits;
}

/** Aposiopesis candidates: lines breaking off on ellipsis or dash. */
export function detectAposiopesis(input: RhetoricTextInput): RhetoricHit[] {
  const lines = resolveLines(input);
  return aposiopesisHits(splitRhetoricalClauses(lines), lines);
}

/* ------------------------------------------------------------------ */
/* The five canons as checklist data                                   */
/* ------------------------------------------------------------------ */

export type RhetoricCanonId =
  | "invention"
  | "arrangement"
  | "style"
  | "memory"
  | "delivery";

export interface CanonChecklistItem {
  id: string;
  /** A question the writer asks of the piece. */
  prompt: string;
  /** What answering it tends to involve, in this tradition. */
  note: string;
  relatedFigures: readonly RhetoricFigureId[];
}

export interface RhetoricCanon {
  id: RhetoricCanonId;
  name: string;
  latin: string;
  greek: string;
  /** The canon's job in the classical scheme. */
  purpose: string;
  /** How the canon reads beyond formal oratory: page, song, screen. */
  beyondOratory: string;
  checklist: readonly CanonChecklistItem[];
  provenance: Provenance;
}

function canonItem(
  id: string,
  prompt: string,
  note: string,
  relatedFigures: readonly RhetoricFigureId[] = [],
): CanonChecklistItem {
  return { id, prompt, note, relatedFigures };
}

function canon(partial: Omit<RhetoricCanon, "provenance">): RhetoricCanon {
  return { ...partial, provenance: PD_FACTS_PROVENANCE };
}

/**
 * The five canons of classical rhetoric, as working checklist data.
 * The checklist is a set of questions to sit with, in any order, as
 * many times as the piece asks; checking an item records that the
 * writer considered it, not that the piece passed anything.
 */
export const FIVE_CANONS: readonly RhetoricCanon[] = [
  canon({
    id: "invention",
    name: "Invention",
    latin: "inventio",
    greek: "heuresis",
    purpose:
      "Finding what there is to say: the arguments, stories, images, and evidence the piece will be built from, before any of it is ordered or worded.",
    beyondOratory:
      "For a song or poem this is the material-gathering pass — scenes, lines, and details collected before structure; for fiction, the events and pressures a chapter has to work with.",
    checklist: [
      canonItem(
        "invention-stakes",
        "What is at stake in this piece, and for whom?",
        "Naming the stakes first keeps later choices pointed; a piece can carry several stakes at once, in tension.",
      ),
      canonItem(
        "invention-material",
        "What concrete material carries it — scenes, examples, images, facts?",
        "The classical topics (definition, cause, comparison, testimony) are prompts for finding material, not boxes every piece must fill.",
      ),
      canonItem(
        "invention-other-side",
        "What would the other side, the other character, or the sceptical listener say?",
        "Hearing the counter-case during invention is what lets arrangement answer it where the piece chooses, or leave it standing on purpose.",
      ),
      canonItem(
        "invention-unsaid",
        "What is deliberately left unsaid, and does the piece know it?",
        "Withholding is a material choice too; the checklist only asks that it be a choice the writer can point to.",
      ),
    ],
  }),
  canon({
    id: "arrangement",
    name: "Arrangement",
    latin: "dispositio",
    greek: "taxis",
    purpose:
      "Ordering the material: what opens, what builds, where the turn falls, and what the ending is left holding.",
    beyondOratory:
      "Verse order, section order, chapter order, scene order — the same questions at every scale, and the scale the writer is working at is the one that matters.",
    checklist: [
      canonItem(
        "arrangement-opening",
        "Does the opening set up what the piece actually delivers?",
        "An opening is a promise about kind, not a summary; checking the fit is about the promise, not about hooking at any cost.",
      ),
      canonItem(
        "arrangement-build",
        "Where does the piece build, and where does it turn?",
        "Builds and turns can be marked on the draft; a piece with no marked turn may be a meditation rather than an argument, which is its own shape.",
        ["tricolon", "parallelism"],
      ),
      canonItem(
        "arrangement-proportion",
        "Are the parts in proportion to their weight in the piece?",
        "Proportion is read against the piece's own centre of gravity; a long digression the writer loves is a decision, not a defect.",
      ),
      canonItem(
        "arrangement-ending",
        "What does the ending leave ringing — and is that the intended note?",
        "Endings are heard backwards over everything before them; reading the last lines aloud against the first is the classical check.",
        ["anaphora"],
      ),
    ],
  }),
  canon({
    id: "style",
    name: "Style",
    latin: "elocutio",
    greek: "lexis",
    purpose:
      "The wording itself: diction, sentence and line shape, and the figures that give emphasis its architecture.",
    beyondOratory:
      "This is the canon the figures analyzer serves. On the page and in the booth alike, style is where a writer's fingerprint is most audible.",
    checklist: [
      canonItem(
        "style-figures",
        "Where do figures (repetition, parallelism, contrast, series, questions) carry emphasis — and where is plain statement doing the work?",
        "Figures are emphasis architecture; plain style beside them is what makes the emphasis audible. Neither is the correct amount.",
        RHETORIC_FIGURE_IDS,
      ),
      canonItem(
        "style-diction",
        "Is the diction's register steady, or shifting on purpose?",
        "Register shifts (formal to street, archaic to slang) are code-switching craft when the writer can hear them happening.",
      ),
      canonItem(
        "style-rhythm",
        "Do sentence and line lengths move the way the piece breathes?",
        "Reading aloud is the test the tradition prescribes; the page's punctuation is a score for that breath.",
        ["parallelism", "tricolon"],
      ),
      canonItem(
        "style-images",
        "Are the images concrete enough to be seen, heard, or touched?",
        "Abstract words carry argument; concrete images carry memory. A piece usually wants both, in its own ratio.",
      ),
    ],
  }),
  canon({
    id: "memory",
    name: "Memory",
    latin: "memoria",
    greek: "mneme",
    purpose:
      "Holding the piece in mind well enough to deliver it without the page: structure as a place the speaker can walk through.",
    beyondOratory:
      "For page writers this is the read-it-tomorrow canon: whether the piece's shape is memorable to its own writer is a fair proxy for whether a reader can hold it. For performers it is rehearsal itself.",
    checklist: [
      canonItem(
        "memory-without-page",
        "Can the piece be said, sung, or retold without looking?",
        "Where memory stumbles is information about structure, not about the writer; those are the joints arrangement can strengthen.",
      ),
      canonItem(
        "memory-anchors",
        "What anchors each section — a refrain, a repeated opening, a returning image?",
        "Anchors are memory architecture for listener and performer alike; anaphora and tricolon are two of the classical anchor shapes.",
        ["anaphora", "tricolon"],
      ),
      canonItem(
        "memory-chunks",
        "Does the piece break into chunks a mind can carry?",
        "The classical memory palace assigned each part a room; sections, verses, and scenes do the same work when their order is walkable.",
      ),
      canonItem(
        "memory-cues",
        "Are there cues at the transitions — a word, a sound, a turn — that hand over to the next part?",
        "Cues are written for the performer first; a listener who never notices them still benefits from the smoothness.",
      ),
    ],
  }),
  canon({
    id: "delivery",
    name: "Delivery",
    latin: "pronuntiatio / actio",
    greek: "hypokrisis",
    purpose:
      "The piece as performed: voice, pace, pause, emphasis, and presence in the room or on the record.",
    beyondOratory:
      "A recorded take, a live reading, a slam stage, a voice note — delivery is where the written figures either land or stay ink. Silent page work still has a delivery: the reader's inner voice, scored by punctuation and line breaks.",
    checklist: [
      canonItem(
        "delivery-breath",
        "Where are the breaths, and do the lines fit them?",
        "Breath places are composition, not afterthought; marking them on the draft is the oldest delivery notation there is.",
        ["parallelism"],
      ),
      canonItem(
        "delivery-pace",
        "Where does pace press forward, and where does it hold?",
        "Pace changes are emphasis; a held pause before a landing line does work no extra words can.",
        ["tricolon"],
      ),
      canonItem(
        "delivery-emphasis",
        "Which words take the stress in each key line?",
        "Stress chooses meaning: the same question stressed three ways is three different questions, rhetorical or otherwise.",
        ["rhetorical-question", "anaphora"],
      ),
      canonItem(
        "delivery-room",
        "What does the room, the mic, or the page do to this piece — and has it been heard there?",
        "A piece checked only in the head is unchecked in the medium it will live in; one honest listen is the canon's whole demand.",
      ),
    ],
  }),
];

export const RHETORIC_CANON_IDS: readonly RhetoricCanonId[] = FIVE_CANONS.map(
  (c) => c.id,
);

export function getRhetoricCanon(id: string): RhetoricCanon | null {
  return FIVE_CANONS.find((c) => c.id === id) ?? null;
}

/** Every checklist item across the five canons, in canon order. */
export const CANON_CHECKLIST_ITEMS: readonly CanonChecklistItem[] =
  FIVE_CANONS.flatMap((c) => c.checklist);

export interface CanonChecklistStateItem extends CanonChecklistItem {
  checked: boolean;
}

export interface CanonChecklistStateCanon {
  canonId: RhetoricCanonId;
  name: string;
  items: CanonChecklistStateItem[];
  checkedCount: number;
  itemCount: number;
}

export interface CanonChecklistState {
  canons: CanonChecklistStateCanon[];
  /** Items the writer has marked considered. A record of attention, not a grade. */
  checkedCount: number;
  itemCount: number;
  /** Checked ids that match no checklist item, reported rather than dropped silently. */
  unknownCheckedIds: string[];
  note: string;
}

const CHECKLIST_NOTE =
  "Checked items record that the writer considered the question; the count is a record of attention, not a grade of the piece.";

/**
 * Fresh checklist state from a set of checked item ids. The catalog
 * data is copied, so callers can hold and toggle state without ever
 * mutating FIVE_CANONS.
 */
export function createCanonChecklist(
  checkedIds: readonly string[] = [],
): CanonChecklistState {
  const checked = new Set(checkedIds);
  const known = new Set(CANON_CHECKLIST_ITEMS.map((item) => item.id));
  const canons = FIVE_CANONS.map((canonEntry) => {
    const items = canonEntry.checklist.map((item) => ({
      ...item,
      relatedFigures: [...item.relatedFigures],
      checked: checked.has(item.id),
    }));
    return {
      canonId: canonEntry.id,
      name: canonEntry.name,
      items,
      checkedCount: items.filter((item) => item.checked).length,
      itemCount: items.length,
    };
  });
  return {
    canons,
    checkedCount: canons.reduce((sum, c) => sum + c.checkedCount, 0),
    itemCount: canons.reduce((sum, c) => sum + c.itemCount, 0),
    unknownCheckedIds: [...checked].filter((id) => !known.has(id)),
    note: CHECKLIST_NOTE,
  };
}

/**
 * Toggle one checklist item, returning new state; the input state is
 * not mutated. An unknown id returns the state unchanged — the
 * catalog is the authority on which items exist.
 */
export function toggleCanonChecklistItem(
  state: CanonChecklistState,
  itemId: string,
): CanonChecklistState {
  const checkedIds: string[] = [];
  let found = false;
  for (const canonEntry of state.canons) {
    for (const item of canonEntry.items) {
      if (item.id === itemId) {
        found = true;
        if (!item.checked) checkedIds.push(item.id);
      } else if (item.checked) {
        checkedIds.push(item.id);
      }
    }
  }
  if (!found) return state;
  return createCanonChecklist([...checkedIds, ...state.unknownCheckedIds]);
}

/* ------------------------------------------------------------------ */
/* Whole-text analysis                                                 */
/* ------------------------------------------------------------------ */

export interface RhetoricInput {
  /** One entry per line. Takes precedence over `text` when both are given. */
  lines?: readonly string[];
  /** Whole text; split on newlines. */
  text?: string;
  /**
   * Include candidate hits (antithesis markers, rhetorical questions,
   * skeleton-only parallelism). Default true; turning it off leaves
   * only shapes observed on the page.
   */
  includeCandidates?: boolean;
}

export interface RhetoricSummary {
  /** Lines carrying text (blank lines and section headers excluded). */
  contentLineCount: number;
  clauseCount: number;
  /** Every question segment, flagged or not. */
  questionCount: number;
  hitCount: number;
  candidateHitCount: number;
  /** Figures with at least one hit, in catalog order. */
  figuresPresent: RhetoricFigureId[];
}

export interface RhetoricAnalysis {
  clauses: RhetoricalClause[];
  /** All hits, ordered by first line, then first clause, then catalog order. */
  hits: RhetoricHit[];
  byFigure: Record<RhetoricFigureId, RhetoricHit[]>;
  /** Hit counts per figure, zero-filled. Counts describe occurrence, not quality. */
  counts: Record<RhetoricFigureId, number>;
  summary: RhetoricSummary;
  /** The five canons checklist data, for the writer to work through beside the hits. */
  canons: readonly RhetoricCanon[];
  assumptions: string[];
  notes: string[];
}

const FIGURE_ORDER: ReadonlyMap<RhetoricFigureId, number> = new Map(
  RHETORIC_FIGURE_IDS.map((id, i) => [id, i]),
);

function emptyByFigure(): Record<RhetoricFigureId, RhetoricHit[]> {
  return Object.fromEntries(
    RHETORIC_FIGURE_IDS.map((id) => [id, [] as RhetoricHit[]]),
  ) as Record<RhetoricFigureId, RhetoricHit[]>;
}

/**
 * Describe the rhetoric figures in a text. Pure and deterministic:
 * same input, same hits, input never mutated. Missing or empty text
 * yields an honest empty reading with a note, never invented figures.
 */
export function analyzeRhetoric(
  input: RhetoricTextInput | RhetoricInput,
): RhetoricAnalysis {
  const objectInput: RhetoricInput | null =
    typeof input === "object" && !Array.isArray(input)
      ? (input as RhetoricInput)
      : null;
  const lines = objectInput
    ? resolveLines(objectInput.lines ?? objectInput.text ?? "")
    : resolveLines(input as RhetoricTextInput);
  const includeCandidates = objectInput?.includeCandidates ?? true;

  const clauses = splitRhetoricalClauses(lines);
  const allHits = [
    ...anaphoraHits(clauses),
    ...parallelismHits(clauses),
    ...antithesisHits(clauses),
    ...tricolonHits(clauses, lines),
    ...rhetoricalQuestionHits(clauses),
    ...epistropheHits(clauses),
    ...symploceHits(clauses),
    ...anadiplosisHits(clauses),
    ...epanalepsisHits(clauses),
    ...epizeuxisHits(clauses),
    ...antimetaboleHits(clauses),
    ...polysyndetonHits(clauses),
    ...asyndetonHits(clauses),
    ...hyperbatonHits(clauses),
    ...apostropheHits(clauses),
    ...simileHits(clauses),
    ...personificationHits(clauses),
    ...litotesHits(clauses),
    ...oxymoronHits(clauses),
    ...aposiopesisHits(clauses, lines),
  ].sort(
    (a, b) =>
      (a.lines[0] ?? 0) - (b.lines[0] ?? 0) ||
      (a.clauseIndexes[0] ?? 0) - (b.clauseIndexes[0] ?? 0) ||
      (FIGURE_ORDER.get(a.figure) ?? 0) - (FIGURE_ORDER.get(b.figure) ?? 0),
  );
  const hits = includeCandidates
    ? allHits
    : allHits.filter((hit) => hit.certainty === "observed");

  const byFigure = emptyByFigure();
  for (const hit of hits) byFigure[hit.figure].push(hit);
  const counts = Object.fromEntries(
    RHETORIC_FIGURE_IDS.map((id) => [id, byFigure[id].length]),
  ) as Record<RhetoricFigureId, number>;

  const contentLineCount = lines.filter(
    (line) => line.trim() !== "" && !isHeaderLine(line),
  ).length;
  const questionCount = clauses.filter((c) => c.isQuestion).length;
  const candidateHitCount = hits.filter(
    (hit) => hit.certainty === "candidate",
  ).length;

  const notes: string[] = [];
  if (clauses.length === 0) {
    notes.push(
      "No text to read: the input held no clauses, so no figures are described. That is an empty reading, not a finding about the writing.",
    );
  } else if (hits.length === 0) {
    notes.push(
      `No rhetoric figures were observed in this text (the catalog reads ${RHETORIC_FIGURES.length} figures, from anaphora to aposiopesis). Plain style is a tradition of its own; absence of these figures describes the surface, not the craft.`,
    );
  }
  if (!includeCandidates && allHits.length > hits.length) {
    notes.push(
      `${allHits.length - hits.length} candidate hit(s) were set aside by the includeCandidates option; only shapes observed on the page are shown.`,
    );
  }
  if (candidateHitCount > 0) {
    notes.push(
      `${candidateHitCount} hit(s) are candidates: their markers are on the page, but the figure turns on meaning or intent, which only the writer can confirm.`,
    );
  }
  if (questionCount > 0 && byFigure["rhetorical-question"].length === 0) {
    notes.push(
      `${questionCount} question(s) were observed and none carried rhetorical markers, so none is flagged; a question asked plainly is described as a question.`,
    );
  }

  return {
    clauses,
    hits,
    byFigure,
    counts,
    summary: {
      contentLineCount,
      clauseCount: clauses.length,
      questionCount,
      hitCount: hits.length,
      candidateHitCount,
      figuresPresent: RHETORIC_FIGURE_IDS.filter((id) => counts[id] > 0),
    },
    canons: FIVE_CANONS,
    assumptions: [
      "Clauses are punctuation segments (commas, semicolons, colons, dashes, sentence punctuation), not a grammatical parse; blank lines and section headers break successive-clause runs.",
      "Parallelism reads a function-word skeleton from spelling, not parts of speech; skeleton-only matches are candidates.",
      "Antithesis, rhetorical-question, antimetabole, asyndeton, hyperbaton, apostrophe, simile, personification, litotes, oxymoron, and aposiopesis hits are candidates by construction: markers are observed, while opposed ideas, intent, and the writer's world are the writer's reading. Repetition and arrangement shapes (anaphora, epistrophe, symploce, anadiplosis, epanalepsis, epizeuxis, polysyndeton) are observed on the page.",
      "Counts describe how often a shape occurs. There is no score or grade in this reading, and a text with no figures observed is described, not faulted.",
    ],
    notes,
  };
}
