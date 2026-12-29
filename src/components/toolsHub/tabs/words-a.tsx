/* ToolsHub words tab, section group a: lazily loaded so no
 * single tab chunk exceeds the 250KB gz budget. Sections moved
 * verbatim; see ../shared.tsx for the honesty contract. */
import { COLLOCATION_KINDS, COLLOCATION_TABLES_REVIEW_DUE, COLLOCATION_TABLES_VERSION, analyzeCollocations, classifyCollocation, collocatesFor } from "../../../wordlab/collocationDepth";
import type { CollocationKind } from "../../../wordlab/collocationDepth";
import { buildDictionarySearchIndex, createDictionaryUserState, isDictionaryFavorite, toggleDictionaryFavorite } from "../../../wordlab/dictionarySearch";
import type { DictionaryEntryInput, DictionarySearchMode, DictionaryUserState } from "../../../wordlab/dictionarySearch";
import { searchMeaning } from "../../../wordlab/meaningSearch";
import type { MeaningMatchKind } from "../../../wordlab/meaningSearch";
import { STARTER_LEXICON_VERSION, starterLexiconDictionaryEntries, starterLexiconStats } from "../../../wordlab/starterLexicon";
import type { StarterCategory, StarterEra, StarterLexiconEntry, StarterRegion, StarterRegister } from "../../../wordlab/starterLexicon";
import { affixProfile, analyzeWordMorphology, describeMorphology, findWordFamily, groupWordFamilies, suggestFamilyForms } from "../../../wordlab/wordFamilies";
import type { WordFamilyRelation } from "../../../wordlab/wordFamilies";
import { SectionHeading, StatCard, WAVE15_ROW_CAP, copyText, formatNumber, harvestDocumentWords, percentText, wave15Copy } from "../shared";
import { memo, useMemo, useState } from "react";
import type { JSX } from "react";

/* ------------------------------------------------------------------ */
/* Dictionary (starter lexicon search)                                 */
/* ------------------------------------------------------------------ */

/**
 * The dictionary is the hand-authored starter lexicon
 * (src/wordlab/starterLexicon.ts): every hit shows its definition,
 * part of speech, and register — how formal or casual the word
 * feels — plus era, region, origin, and example when the entry has
 * them. Words harvested from this document join the same search so
 * the writer can check their own vocabulary; a document-only word
 * has no starter definition and says so instead of inventing one.
 */

const REGISTER_LABELS: Record<StarterRegister, { name: string; explanation: string }> = {
  formal: { name: "Formal", explanation: "polished and official-sounding" },
  neutral: { name: "Neutral", explanation: "everyday wording that fits most writing" },
  informal: { name: "Informal", explanation: "relaxed and conversational" },
  slang: { name: "Slang", explanation: "casual, current, or in-group wording" },
  literary: { name: "Literary", explanation: "bookish or poetic wording" },
  technical: { name: "Technical", explanation: "a craft or specialist term" },
};

const WORD_CATEGORY_LABELS: Record<StarterCategory, string> = {
  "writing-craft": "Writing craft",
  expressive: "Expressive word",
  slang: "Slang",
};

const ERA_LABELS: Record<StarterEra, string> = {
  established: "long-established use",
  contemporary: "current use",
  emerging: "newer, still emerging use",
  dated: "dated use",
  historical: "historical use",
};

const REGION_LABELS: Record<StarterRegion, string> = {
  general: "general use",
  us: "mainly US use",
  uk: "mainly UK use",
  "us-south": "mainly US South use",
  "us-west": "mainly US West use",
  "us-east": "mainly US East use",
  online: "mainly online use",
};

const SEARCH_MODES: readonly { id: DictionarySearchMode; name: string; explanation: string }[] = [
  { id: "auto", name: "All ways", explanation: "Exact, starting letters, close spellings, and sound-alikes together." },
  { id: "prefix", name: "Starts with", explanation: "Only words that start with the letters you type." },
  { id: "fuzzy", name: "Close spelling", explanation: "Words spelled almost like what you type, typos included." },
  { id: "phonetic", name: "Sounds like", explanation: "Words that sound like what you type, even spelled differently." },
];

type WordFilter = "all" | StarterCategory | "document";

type WordData =
  | { source: "starter"; entry: StarterLexiconEntry }
  | { source: "document" };

const WORD_RESULT_CAP = 40;

function plainMatchReason(reason: string): string {
  const labels: Record<string, string> = {
    exact: "exact spelling",
    prefix: "starts with your letters",
    frequent: "shown while browsing",
    favorite: "starred by you",
    "in this document": "appears in your piece",
  };
  return labels[reason] ?? reason;
}

/** One dictionary card's data, from search or from browsing. */
interface WordHit {
  id: string;
  headword: string;
  variants: readonly string[];
  data: WordData;
  matchedForm: string;
  reasons: readonly string[];
}

function WordFinder(props: { documentText: string }): JSX.Element {
  const [query, setQuery] = useState("");
  const [mode, setMode] = useState<DictionarySearchMode>("auto");
  const [filter, setFilter] = useState<WordFilter>("all");
  const [register, setRegister] = useState<StarterRegister | "all">("all");
  const [userState, setUserState] = useState<DictionaryUserState>(createDictionaryUserState);
  const [status, setStatus] = useState("");
  const stats = useMemo(starterLexiconStats, []);

  const documentWords = useMemo(
    () => harvestDocumentWords(props.documentText),
    [props.documentText],
  );

  const { index, allEntries } = useMemo(() => {
    const starterInputs = starterLexiconDictionaryEntries();
    const starterForms = new Set<string>();
    for (const input of starterInputs) {
      if (input.headword) starterForms.add(input.headword);
      for (const variant of input.variants ?? []) starterForms.add(variant);
    }
    const entries: DictionaryEntryInput[] = starterInputs.map((input) => ({
      ...input,
      data: {
        source: "starter",
        entry: input.data as StarterLexiconEntry,
      } satisfies WordData,
    }));
    // Document words that the starter dictionary already covers keep
    // their definition; the search boosts them via documentWords
    // below and the card notes that they appear in the piece. Only
    // uncovered spellings become document-only entries.
    const harvested = [...documentWords.entries()]
      .filter(([word]) => !starterForms.has(word))
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 500);
    const maxCount = harvested[0]?.[1] ?? 1;
    for (const [word, count] of harvested) {
      entries.push({
        headword: word,
        frequencyScore: count / maxCount,
        data: { source: "document" } satisfies WordData,
      });
    }
    return {
      index: buildDictionarySearchIndex(entries, {
        datasetVersion: STARTER_LEXICON_VERSION,
      }),
      // Every entry, for browsing: the search index's empty-query
      // surface is a capped shortlist, which would make the kind
      // and register filters below silently incomplete.
      allEntries: entries.map((entry): WordHit => ({
        id: entry.id ?? entry.headword ?? "",
        headword: entry.headword ?? "",
        variants: entry.variants ?? [],
        data: entry.data as WordData,
        matchedForm: entry.headword ?? "",
        reasons: ["frequent"],
      })),
    };
  }, [documentWords]);

  const browsing = query.trim() === "";
  const result = useMemo(
    () => (browsing ? null : index.search(query, {
      mode,
      // Search wide, then apply the kind/register filters below, so
      // filtering never hides matches the search already found.
      limit: 400,
      userState,
      documentWords: documentWords.keys(),
    })),
    [index, query, mode, userState, documentWords, browsing],
  );

  const inDocument = (headword: string, variants: readonly string[]): boolean =>
    documentWords.has(headword) || variants.some((variant) => documentWords.has(variant));

  const sourceHits: WordHit[] = result
    ? result.hits.map((hit) => ({
        id: hit.entry.id,
        headword: hit.headword,
        variants: hit.entry.variants,
        data: hit.entry.data as WordData,
        matchedForm: hit.matchedForm,
        reasons: hit.reasons,
      }))
    : [...allEntries].sort((a, b) => {
        const starredA = isDictionaryFavorite(userState, a.headword) ? 0 : 1;
        const starredB = isDictionaryFavorite(userState, b.headword) ? 0 : 1;
        if (starredA !== starredB) return starredA - starredB;
        const docA = inDocument(a.headword, a.variants) ? 0 : 1;
        const docB = inDocument(b.headword, b.variants) ? 0 : 1;
        if (docA !== docB) return docA - docB;
        return a.headword.localeCompare(b.headword);
      });

  const filtered = sourceHits.filter((hit) => {
    const data = hit.data;
    if (filter === "document") {
      if (!inDocument(hit.headword, hit.variants)) return false;
    } else if (filter !== "all") {
      if (data.source !== "starter" || data.entry.category !== filter) return false;
    }
    if (register !== "all") {
      if (data.source !== "starter") return false;
      if (!data.entry.senses.some((sense) => sense.register === register)) return false;
    }
    return true;
  });
  const shown = filtered.slice(0, WORD_RESULT_CAP);
  const filtersActive = query.trim() !== "" || filter !== "all" || register !== "all";

  const filterChoices: readonly { id: WordFilter; name: string; explanation: string }[] = [
    { id: "all", name: "All words", explanation: "Starter dictionary entries and words from your piece together." },
    {
      id: "writing-craft",
      name: `Writing craft (${stats.byCategory["writing-craft"]})`,
      explanation: "Terms for how writing and songs are built, like metaphor or hook.",
    },
    {
      id: "expressive",
      name: `Expressive words (${stats.byCategory.expressive})`,
      explanation: "Everyday words with feeling in them, like grief, ember, or defiant.",
    },
    {
      id: "slang",
      name: `Slang (${stats.byCategory.slang})`,
      explanation: "Casual and current wording, with where it comes from when that is known.",
    },
    {
      id: "document",
      name: "From your piece",
      explanation: "Words that appear in this piece, with a definition where the starter dictionary has one.",
    },
  ];

  const copyWord = (text: string, done: string) => {
    void copyText(text).then((ok) =>
      setStatus(ok ? done : `Copy did not work on this device. Here it is to type: ${text}`));
  };

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Look up a word"
        explanation={
          `Searching ${stats.entryCount} starter dictionary entries ` +
          `(${stats.byCategory["writing-craft"]} writing craft, ` +
          `${stats.byCategory.expressive} expressive, ${stats.byCategory.slang} slang) ` +
          `plus ${documentWords.size} different words from your piece. ` +
          "Definitions were hand-written for VersoPad as a starting point, " +
          "so treat slang era, region, and origin notes as guidance, not verified facts."
        }
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-word-query">
          Word to look for
        </label>
        <input
          id="vp-tools-word-query"
          className="vp-tools-input"
          type="search"
          value={query}
          placeholder="Try “metaphor”, “glow up”, or how a word sounds"
          autoComplete="off"
          onChange={(event) => setQuery(event.target.value)}
        />
        <p className="vp-tools-note">
          Leave it empty to browse — your starred words and words from
          your piece come first. “How to match” applies once you type.
        </p>
      </div>

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-mode-label">How to match</span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-mode-label">
          {SEARCH_MODES.map((option) => (
            <button
              key={option.id}
              type="button"
              className="vp-tools-choice"
              aria-pressed={mode === option.id}
              onClick={() => setMode(option.id)}
            >
              <span className="vp-tools-choice__name">{option.name}</span>
              <span className="vp-tools-choice__text">{option.explanation}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-word-filter-label">Kind of word</span>
        <div className="vp-tools-choices" role="group" aria-labelledby="vp-tools-word-filter-label">
          {filterChoices.map((option) => (
            <button
              key={option.id}
              type="button"
              className="vp-tools-choice"
              aria-pressed={filter === option.id}
              onClick={() => setFilter(option.id)}
            >
              <span className="vp-tools-choice__name">{option.name}</span>
              <span className="vp-tools-choice__text">{option.explanation}</span>
            </button>
          ))}
        </div>
      </div>

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-register-select">
          Register — how formal or casual the word feels
        </label>
        <select
          id="vp-tools-register-select"
          className="vp-tools-input"
          value={register}
          onChange={(event) => setRegister(event.target.value as StarterRegister | "all")}
        >
          <option value="all">Any register</option>
          {(Object.keys(REGISTER_LABELS) as StarterRegister[]).map((value) => (
            <option key={value} value={value}>
              {REGISTER_LABELS[value].name} — {REGISTER_LABELS[value].explanation}
            </option>
          ))}
        </select>
        <p className="vp-tools-note">
          Register is labeled on every starter dictionary entry. Words
          that only come from your piece have no register label, so a
          register choice hides them.
        </p>
      </div>

      <SectionHeading
        title={query.trim() === "" ? "Words to browse" : `Words matching “${query.trim()}”`}
        explanation={
          filtered.length === 0
            ? browsing
              ? "No words in this group yet. Pick another kind of word, or clear the filters."
              : "Nothing matched. Try fewer letters, switch “How to match” to Sounds like, or clear the filters."
            : `Showing ${shown.length} of ${filtered.length} ${browsing ? "words in this group" : "matching words"}. ` +
              "Each card gives the definition and register first, then why it matched."
        }
      />
      {result?.truncated && (
        <p className="vp-tools-note">
          So many words matched that the search stopped early. More
          letters will narrow it down.
        </p>
      )}
      {filtersActive && (
        <button
          type="button"
          className="vp-tools-button vp-tools-button--wide"
          onClick={() => { setQuery(""); setFilter("all"); setRegister("all"); setStatus(""); }}
        >
          Clear search and filters
        </button>
      )}
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
      <ul className="vp-tools-list">
        {shown.map((hit) => {
          const data = hit.data;
          const entry = data.source === "starter" ? data.entry : null;
          const starred = isDictionaryFavorite(userState, hit.headword);
          const appears = inDocument(hit.headword, hit.variants);
          return (
            <li key={hit.id} className="vp-tools-card vp-tools-word">
              <div className="vp-tools-card__head">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-word__name">{hit.headword}</span>
                  <span className="vp-tools-row__text">
                    {entry
                      ? `${entry.pos} · ${WORD_CATEGORY_LABELS[entry.category]} · starter dictionary`
                      : "From your piece · no starter dictionary entry"}
                    {appears && entry ? " · also in your piece" : ""}
                  </span>
                </div>
              </div>

              {entry ? (
                entry.senses.map((sense, senseIndex) => (
                  <div key={senseIndex} className="vp-tools-word__sense">
                    <p className="vp-tools-definition">
                      <strong>Definition:</strong> {sense.gloss}
                    </p>
                    <p className="vp-tools-card__text">
                      <strong>Register:</strong> {REGISTER_LABELS[sense.register].name} —{" "}
                      {REGISTER_LABELS[sense.register].explanation}
                    </p>
                    <p className="vp-tools-card__text">
                      {ERA_LABELS[sense.era]} · {REGION_LABELS[sense.region]}
                      {sense.originCommunity ? ` · comes from ${sense.originCommunity}` : ""}
                    </p>
                    {sense.example && (
                      <p className="vp-tools-card__text">
                        <strong>Example:</strong> “{sense.example}”
                      </p>
                    )}
                  </div>
                ))
              ) : (
                <p className="vp-tools-definition">
                  No definition in the starter dictionary for this word.
                  It is listed because it appears in your piece, spelled
                  the way you wrote it.
                </p>
              )}

              {entry && entry.variants.length > 0 && (
                <p className="vp-tools-card__text">
                  Also written: {entry.variants.join(", ")}
                </p>
              )}
              <p className="vp-tools-row__text">
                Matched: {hit.reasons.map(plainMatchReason).join(", ") || "match"}
                {hit.matchedForm !== hit.headword ? ` · matched “${hit.matchedForm}”` : ""}
              </p>

              <div className="vp-tools-actions">
                <button
                  type="button"
                  className="vp-tools-button"
                  aria-pressed={starred}
                  aria-label={starred ? `Unstar ${hit.headword}` : `Star ${hit.headword}`}
                  onClick={() => setUserState((state) => toggleDictionaryFavorite(state, hit.headword))}
                >
                  {starred ? "Starred" : "Star"}
                </button>
                <button
                  type="button"
                  className="vp-tools-button"
                  aria-label={`Copy the word ${hit.headword}`}
                  onClick={() => copyWord(hit.headword, `Copied “${hit.headword}”. Paste it wherever you need it.`)}
                >
                  Copy word
                </button>
                {entry && (
                  <button
                    type="button"
                    className="vp-tools-button"
                    aria-label={`Copy ${hit.headword} with its definition and register`}
                    onClick={() => copyWord(
                      entry.senses
                        .map((sense) =>
                          `${hit.headword} (${entry.pos}, ${REGISTER_LABELS[sense.register].name.toLowerCase()} register): ${sense.gloss}`)
                        .join("\n"),
                      `Copied “${hit.headword}” with its definition and register.`,
                    )}
                  >
                    Copy with definition
                  </button>
                )}
              </div>
            </li>
          );
        })}
      </ul>
      {filtered.length > shown.length && (
        <p className="vp-tools-note">
          {filtered.length - shown.length} more words in this group are
          not shown. Search, or pick a kind of word or register, to narrow the list.
        </p>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Meaning search (reverse dictionary over the starter lexicon)        */
/* ------------------------------------------------------------------ */

/**
 * Meaning search (src/wordlab/meaningSearch.ts): the writer types
 * the meaning they have in mind and gets starter-lexicon words whose
 * hand-written definitions contain those words. It is keyword
 * matching over definition text, not semantic search — no synonyms
 * are guessed, the headword itself is not searched (that is the
 * spelling lookup below), and a meaning no definition mentions
 * honestly returns nothing. Every hit shows which of the writer's
 * words matched, how they matched, and the definition's provenance:
 * who wrote it, that it is single-source guidance, and when it is
 * due for review.
 */

const MEANING_RESULT_CAP = 20;

const MEANING_MATCH_LABELS: Record<MeaningMatchKind, string> = {
  exact: "same word in the definition",
  stem: "same root word in the definition",
  prefix: "definition word starts the same way",
  example: "matched in the example sentence, not the definition",
};

const MEANING_EXAMPLES: readonly { query: string; explanation: string }[] = [
  { query: "deep sorrow after a loss", explanation: "Words for grief and mourning." },
  { query: "without feeling", explanation: "Words for numbness and detachment." },
  { query: "first light of day", explanation: "Words for dawn and first light." },
];

function MeaningFinder(): JSX.Element {
  const [query, setQuery] = useState("");
  const [matchMode, setMatchMode] = useState<"any" | "all">("any");
  const [includeExamples, setIncludeExamples] = useState(false);
  const [status, setStatus] = useState("");

  const trimmed = query.trim();
  const result = useMemo(
    () => (trimmed === ""
      ? null
      : searchMeaning(trimmed, {
          limit: MEANING_RESULT_CAP,
          matchMode,
          includeExamples,
        })),
    [trimmed, matchMode, includeExamples],
  );

  const copyMeaning = (text: string, done: string) => {
    void copyText(text).then((ok) =>
      setStatus(ok ? done : `Copy did not work on this device. Here it is to type: ${text}`));
  };

  return (
    <div className="vp-tools-stack">
      <SectionHeading
        title="Find a word by its meaning"
        explanation={
          "Know the meaning but not the word? Type the meaning in your " +
          "own words and this searches the starter dictionary's " +
          "hand-written definitions for those words. It matches words, " +
          "not ideas, so a meaning no definition mentions finds nothing " +
          "— try different wording. Spelling lookup is further down."
        }
      />
      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-meaning-query">
          Meaning you are looking for
        </label>
        <input
          id="vp-tools-meaning-query"
          className="vp-tools-input"
          type="search"
          value={query}
          placeholder="For example “deep sorrow after a loss”"
          autoComplete="off"
          aria-describedby="vp-tools-meaning-note"
          onChange={(event) => setQuery(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-meaning-note">
          Small connecting words like “the” and “of” are ignored. Word
          endings are folded, so “mourning” also matches “mourn”.
        </p>
      </div>

      {trimmed === "" && (
        <div className="vp-tools-field">
          <span className="vp-tools-label" id="vp-tools-meaning-examples-label">
            Try a meaning
          </span>
          <div
            className="vp-tools-choices"
            role="group"
            aria-labelledby="vp-tools-meaning-examples-label"
          >
            {MEANING_EXAMPLES.map((example) => (
              <button
                key={example.query}
                type="button"
                className="vp-tools-choice"
                onClick={() => setQuery(example.query)}
              >
                <span className="vp-tools-choice__name">“{example.query}”</span>
                <span className="vp-tools-choice__text">{example.explanation}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      <div className="vp-tools-field">
        <span className="vp-tools-label" id="vp-tools-meaning-mode-label">
          How many of your words must match?
        </span>
        <div
          className="vp-tools-choices"
          role="group"
          aria-labelledby="vp-tools-meaning-mode-label"
        >
          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={matchMode === "any"}
            onClick={() => setMatchMode("any")}
          >
            <span className="vp-tools-choice__name">Any of them</span>
            <span className="vp-tools-choice__text">
              Words matching more of your meaning come first; partial
              matches still show below them.
            </span>
          </button>
          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={matchMode === "all"}
            onClick={() => setMatchMode("all")}
          >
            <span className="vp-tools-choice__name">All of them</span>
            <span className="vp-tools-choice__text">
              Only definitions that mention every word you typed.
            </span>
          </button>
          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={includeExamples}
            onClick={() => setIncludeExamples((value) => !value)}
          >
            <span className="vp-tools-choice__name">
              Also search example sentences: {includeExamples ? "on" : "off"}
            </span>
            <span className="vp-tools-choice__text">
              Examples illustrate use; they are not the definition, so
              matches there rank lower and say so.
            </span>
          </button>
        </div>
      </div>

      {result !== null && (
        <>
          <SectionHeading
            title={`Words meaning something like “${trimmed}”`}
            explanation={
              result.terms.length === 0
                ? "Those are all connecting words, so there is nothing to " +
                  "search for. Add a word that carries the meaning itself."
                : result.hits.length === 0
                  ? `No starter definition mentions ${result.terms.join(", ")}. ` +
                    "That is an honest empty result, not a missing word list " +
                    "— try plainer or different words for the same meaning."
                  : `Searched for: ${result.terms.join(", ")}. Showing ` +
                    `${result.hits.length} of ${result.candidateCount} matching ` +
                    `${result.candidateCount === 1 ? "word" : "words"}, best ` +
                    "matches first. Each card says why it matched and where " +
                    "its definition came from."
            }
          />
          {result.truncated && (
            <p className="vp-tools-note">
              The search stopped early to stay fast, so some weaker
              matches may be missing. Fewer, plainer words will narrow it.
            </p>
          )}
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => { setQuery(""); setStatus(""); }}
          >
            Clear meaning search
          </button>
          {status !== "" && (
            <p className="vp-tools-status" role="status">{status}</p>
          )}
          <ul className="vp-tools-list">
            {result.hits.map((hit) => (
              <li key={hit.entry.id} className="vp-tools-card vp-tools-word">
                <div className="vp-tools-card__head">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-word__name">{hit.headword}</span>
                    <span className="vp-tools-row__text">
                      {hit.pos} · {WORD_CATEGORY_LABELS[hit.category]} ·
                      starter dictionary
                    </span>
                  </div>
                </div>
                <p className="vp-tools-definition">
                  <strong>Definition:</strong> {hit.gloss}
                </p>
                <p className="vp-tools-card__text">
                  <strong>Register:</strong>{" "}
                  {REGISTER_LABELS[hit.sense.register].name} —{" "}
                  {REGISTER_LABELS[hit.sense.register].explanation} ·{" "}
                  {ERA_LABELS[hit.sense.era]} · {REGION_LABELS[hit.sense.region]}
                  {hit.sense.originCommunity
                    ? ` · comes from ${hit.sense.originCommunity}`
                    : ""}
                </p>
                {hit.sense.example && (
                  <p className="vp-tools-card__text">
                    <strong>Example:</strong> “{hit.sense.example}”
                  </p>
                )}
                <p className="vp-tools-card__text">
                  <strong>Why it matched:</strong> {hit.reasons.join("; ")}.
                </p>
                <ul className="vp-tools-list">
                  {hit.termMatches.map((match) => (
                    <li
                      key={`${match.term}-${match.matchedToken}-${match.kind}`}
                      className="vp-tools-row"
                    >
                      <div className="vp-tools-row__main">
                        <span className="vp-tools-row__name">
                          Your word “{match.term}”
                          {match.matchedToken !== match.term
                            ? ` matched “${match.matchedToken}”`
                            : ""}
                        </span>
                        <span className="vp-tools-row__text">
                          {MEANING_MATCH_LABELS[match.kind]}
                        </span>
                      </div>
                    </li>
                  ))}
                </ul>
                <div className="vp-tools-why vp-tools-provenance">
                  <p className="vp-tools-card__text">
                    <strong>Where this definition came from:</strong>{" "}
                    {hit.provenance.source}. It is single-source guidance —
                    written for VersoPad, not yet checked against another
                    dictionary — authored {hit.provenance.authored}, review
                    due {hit.provenance.reviewDue}. Confidence in this
                    definition and its labels:{" "}
                    {Math.round(hit.sense.confidence * 100)}%.
                  </p>
                  <p className="vp-tools-card__text">{hit.provenance.note}</p>
                </div>
                <div className="vp-tools-actions">
                  <button
                    type="button"
                    className="vp-tools-button"
                    aria-label={`Copy the word ${hit.headword}`}
                    onClick={() => copyMeaning(
                      hit.headword,
                      `Copied “${hit.headword}”. Paste it wherever you need it.`,
                    )}
                  >
                    Copy word
                  </button>
                  <button
                    type="button"
                    className="vp-tools-button"
                    aria-label={`Copy ${hit.headword} with its definition and source`}
                    onClick={() => copyMeaning(
                      `${hit.headword} (${hit.pos}, ` +
                        `${REGISTER_LABELS[hit.sense.register].name.toLowerCase()} ` +
                        `register): ${hit.gloss} ` +
                        `[${hit.provenanceLabel}]`,
                      `Copied “${hit.headword}” with its definition and source.`,
                    )}
                  >
                    Copy with definition
                  </button>
                </div>
              </li>
            ))}
          </ul>
          {result.candidateCount > result.hits.length && (
            <p className="vp-tools-note">
              {result.candidateCount - result.hits.length} more matching
              words are not shown. Add a word to your meaning, or switch
              to “All of them”, to narrow the list.
            </p>
          )}
        </>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Wave 13 sections: word families, dialogue depth, prosody, mood     */
/* arc, and reading time with session shape. Each sits inside the     */
/* tab where a writer would look for it, set off with a rule, and     */
/* reuses the readable primitives above: plain names, one-line        */
/* explanations, 48px labeled controls, numbers never standing       */
/* without words saying what they count.                              */
/* ------------------------------------------------------------------ */

/* ---------------- Word families (Dictionary tab) ------------------- */

/**
 * Word families (src/wordlab/wordFamilies.ts): how this piece's own
 * vocabulary groups under shared stems (un- + break + -able), which
 * prefixes and suffixes the piece leans on, and — for a word the
 * writer types — its stem reading, its family inside this piece,
 * and candidate forms built on its stem. Readings are spelling-based
 * candidates with confidence labels, not etymology and never a
 * correctness judgment; a candidate form is "attested" only when it
 * appears in this piece or the starter dictionary, and absence from
 * those lists never means a form is not a word.
 */

const FAMILY_WORD_CAP = 600;

const FAMILY_ROW_PAGE = 12;

const FAMILY_RELATION_LABELS: Record<WordFamilyRelation, string> = {
  base: "base word",
  inflected: "changed form (tense or plural)",
  derived: "built with a suffix",
  prefixed: "built with a prefix",
  "prefixed-derived": "built with a prefix and a suffix",
  compound: "compound word",
};

const FAMILY_CONFIDENCE_LABELS: Record<string, string> = {
  high: "high confidence reading",
  medium: "medium confidence reading",
  low: "low confidence reading — spelling alone cannot settle it",
};

function WordFamilies(props: { documentText: string }): JSX.Element {
  const [query, setQuery] = useState("");
  const [familyCap, setFamilyCap] = useState(FAMILY_ROW_PAGE);
  const [status, setStatus] = useState("");

  const view = useMemo(() => {
    const counts = harvestDocumentWords(props.documentText);
    const ranked = [...counts.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const words = ranked.slice(0, FAMILY_WORD_CAP).map(([word]) => word);
    return {
      words,
      distinctWords: counts.size,
      capped: ranked.length > words.length,
      grouping: groupWordFamilies(words, { limit: 60 }),
      affixes: affixProfile(words),
    };
  }, [props.documentText]);

  const starterWords = useMemo(() => {
    const words: string[] = [];
    for (const entry of starterLexiconDictionaryEntries()) {
      if (entry.headword) words.push(entry.headword);
      for (const variant of entry.variants ?? []) words.push(variant);
    }
    return words;
  }, []);

  const queryWord = query.trim().toLowerCase().match(/[a-z][a-z'-]*/)?.[0] ?? "";
  const lookup = useMemo(() => {
    if (queryWord === "") return null;
    const knownWords = [...view.words, ...starterWords];
    return {
      morphology: analyzeWordMorphology(queryWord, { knownWords }),
      description: describeMorphology(queryWord, { knownWords }),
      family: findWordFamily(queryWord, view.words, {
        knownWords: starterWords,
      }),
      suggestions: suggestFamilyForms(queryWord, {
        knownWords,
        limit: 24,
      }),
    };
  }, [queryWord, view.words, starterWords]);

  const families = view.grouping.families;
  const shownFamilies = families.slice(0, familyCap);

  const copyTextOut = (text: string, done: string) => {
    void copyText(text).then((ok) =>
      setStatus(ok
        ? done
        : "Copy did not work on this device. The words are on this card to read."));
  };

  return (
    <div className="vp-tools-stack vp-tools-wave13-section">
      <SectionHeading
        title="Word families in this piece"
        explanation={
          "Words that share a stem, grouped together: break, breaks, " +
          "unstoppable. Each reading is a spelling-based candidate " +
          "with a confidence label — it describes how the word can " +
          "be read now, not where it came from, and it never calls " +
          "a form wrong."
        }
      />
      {view.words.length === 0 ? (
        <p className="vp-tools-note">
          No words yet. As the piece grows, words built on the same
          stem will group into families here.
        </p>
      ) : (
        <>
          <p className="vp-tools-note">
            Read from {view.words.length} different words in this piece
            {view.capped
              ? ` (the most-used ${FAMILY_WORD_CAP} of ${view.distinctWords} different words, so rarer words may be missing)`
              : ""}
            . {families.length} stem{families.length === 1 ? "" : "s"} carry
            two or more of them; {view.grouping.singletons.length} word
            {view.grouping.singletons.length === 1 ? " stands" : "s stand"} on
            its own stem in this piece.
          </p>
          <div className="vp-tools-stats">
            <StatCard
              name="Words read as stem plus affixes"
              value={`${view.affixes.segmentedWords} of ${view.affixes.totalWords}`}
              explanation="Words where a living prefix or suffix could be read from the spelling."
            />
            <StatCard
              name="Words left whole"
              value={String(view.affixes.opaqueWords)}
              explanation="Words like “king” or “uncle” whose apparent affix is not a living part, left uncarved rather than forced into a family."
            />
            <StatCard
              name="Families found"
              value={String(families.length)}
              explanation="Shared stems with at least two of this piece's words built on them, largest first."
            />
          </div>

          {(view.affixes.prefixes.length > 0
            || view.affixes.suffixes.length > 0) && (
            <>
              <SectionHeading
                title="Prefixes and suffixes this piece leans on"
                explanation="The building pieces your vocabulary actually uses, most-used first, with examples from the piece. Counts describe the list; they grade nothing."
              />
              <ul className="vp-tools-list">
                {[...view.affixes.prefixes.slice(0, 8),
                  ...view.affixes.suffixes.slice(0, 8)].map((use) => (
                  <li
                    key={`${use.kind}-${use.display}`}
                    className="vp-tools-row"
                  >
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        {use.display} — {use.kind}, used in {use.count} word
                        {use.count === 1 ? "" : "s"}
                      </span>
                      <span className="vp-tools-row__text">
                        Commonly contributes: {use.gloss}. Examples:{" "}
                        {use.examples.join(", ")}.
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          {families.length > 0 && (
            <>
              <SectionHeading
                title="Families, largest first"
                explanation="Each card names the shared stem, then every word in the piece built on it and how it is built."
              />
              <ul className="vp-tools-list">
                {shownFamilies.map((family) => (
                  <li key={family.root} className="vp-tools-card">
                    <div className="vp-tools-card__head">
                      <div className="vp-tools-row__main">
                        <span className="vp-tools-word__name">
                          Stem “{family.root}”
                        </span>
                        <span className="vp-tools-row__text">
                          {family.summary}
                        </span>
                      </div>
                    </div>
                    <ul className="vp-tools-list">
                      {family.members.map((member) => (
                        <li key={member.word} className="vp-tools-row">
                          <div className="vp-tools-row__main">
                            <span className="vp-tools-row__name">
                              {member.word} — {member.label}
                            </span>
                            <span className="vp-tools-row__text">
                              {FAMILY_RELATION_LABELS[member.relation]} ·{" "}
                              {FAMILY_CONFIDENCE_LABELS[member.confidence]
                                ?? member.confidence}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ul>
                    {(family.prefixesUsed.length > 0
                      || family.suffixesUsed.length > 0) && (
                      <p className="vp-tools-card__text">
                        Building pieces used:{" "}
                        {[...family.prefixesUsed, ...family.suffixesUsed]
                          .join(", ")}
                        .
                      </p>
                    )}
                    <div className="vp-tools-actions">
                      <button
                        type="button"
                        className="vp-tools-button"
                        aria-label={`Copy the word family for the stem ${family.root}`}
                        onClick={() => copyTextOut(
                          `${family.summary} Members: ${family.members
                            .map((member) => `${member.word} (${member.label})`)
                            .join(", ")}.`,
                          `Copied the “${family.root}” family.`,
                        )}
                      >
                        Copy this family
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
              {families.length > shownFamilies.length && (
                <button
                  type="button"
                  className="vp-tools-button vp-tools-button--wide"
                  onClick={() => setFamilyCap((cap) => cap + FAMILY_ROW_PAGE)}
                >
                  Show more families ({families.length - shownFamilies.length}{" "}
                  more)
                </button>
              )}
            </>
          )}
        </>
      )}

      <div className="vp-tools-field">
        <label className="vp-tools-label" htmlFor="vp-tools-family-query">
          Look at one word's family
        </label>
        <input
          id="vp-tools-family-query"
          className="vp-tools-input"
          type="search"
          value={query}
          placeholder="Try “unstoppable”, “hopelessness”, or a word of your own"
          autoComplete="off"
          aria-describedby="vp-tools-family-query-note"
          onChange={(event) => setQuery(event.target.value)}
        />
        <p className="vp-tools-note" id="vp-tools-family-query-note">
          The word does not need to be in this piece. Its family is
          searched inside this piece's words, and candidate forms are
          checked against this piece plus the starter dictionary.
        </p>
      </div>

      {lookup !== null && (
        <div className="vp-tools-card">
          <div className="vp-tools-card__head">
            <div className="vp-tools-row__main">
              <span className="vp-tools-word__name">
                “{lookup.morphology.word}” — {lookup.morphology.label}
              </span>
              <span className="vp-tools-row__text">
                {FAMILY_RELATION_LABELS[lookup.morphology.relation]} ·{" "}
                {FAMILY_CONFIDENCE_LABELS[lookup.morphology.confidence]
                  ?? lookup.morphology.confidence}
                {lookup.morphology.irregular
                  ? " · listed irregular form"
                  : ""}
                {lookup.morphology.opaque
                  ? " · treated as its own stem"
                  : ""}
              </span>
            </div>
          </div>
          <p className="vp-tools-card__text">{lookup.description}</p>
          {lookup.morphology.segments.length > 0 && (
            <ul className="vp-tools-list">
              {lookup.morphology.segments.map((segment, index) => (
                <li
                  key={`${segment.display}-${index}`}
                  className="vp-tools-row"
                >
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      {segment.display} —{" "}
                      {segment.kind === "root"
                        ? "the shared stem"
                        : `${segment.kind}, ${segment.role}`}
                    </span>
                    <span className="vp-tools-row__text">
                      {segment.gloss}
                      {segment.adjustment
                        ? ` Spelling adjustment: ${segment.adjustment}.`
                        : ""}
                    </span>
                  </div>
                </li>
              ))}
            </ul>
          )}
          {lookup.morphology.adjustments.length > 0 && (
            <p className="vp-tools-card__text">
              Spelling adjustments: {lookup.morphology.adjustments.join("; ")}.
            </p>
          )}
          {lookup.morphology.ambiguities.length > 0 && (
            <p className="vp-tools-card__text">
              <strong>Spelling alone cannot decide:</strong>{" "}
              {lookup.morphology.ambiguities.join(" ")}
            </p>
          )}
          {lookup.morphology.notes.length > 0 && (
            <p className="vp-tools-card__text">
              {lookup.morphology.notes.join(" ")}
            </p>
          )}

          <SectionHeading
            title={`Its family inside this piece`}
            explanation={lookup.family.summary}
          />
          <ul className="vp-tools-list">
            {lookup.family.members.map((member) => (
              <li key={member.word} className="vp-tools-row">
                <div className="vp-tools-row__main">
                  <span className="vp-tools-row__name">
                    {member.word} — {member.label}
                  </span>
                  <span className="vp-tools-row__text">
                    {member.inList
                      ? "In this piece"
                      : "The word you typed; not in this piece yet"}{" "}
                    · {FAMILY_RELATION_LABELS[member.relation]}
                  </span>
                </div>
              </li>
            ))}
          </ul>

          <SectionHeading
            title={`Candidate forms built on “${lookup.suggestions.root}”`}
            explanation={lookup.suggestions.note}
          />
          {lookup.suggestions.forms.length === 0 ? (
            <p className="vp-tools-note">
              No candidate forms could be built from that stem by the
              usual spelling patterns.
            </p>
          ) : (
            <ul className="vp-tools-list">
              {lookup.suggestions.forms.map((candidate) => (
                <li key={candidate.form} className="vp-tools-row">
                  <div className="vp-tools-row__main">
                    <span className="vp-tools-row__name">
                      {candidate.form} — {candidate.affixes.join(" + ")}
                    </span>
                    <span className="vp-tools-row__text">
                      {candidate.gloss}.{" "}
                      {candidate.attested === true
                        ? "Attested: present in this piece or the starter dictionary."
                        : candidate.attested === false
                          ? "Not in this piece or the starter dictionary — that says nothing about whether it is a word; judge it by ear."
                          : "Not checked against a word list."}
                      {candidate.note ? ` ${candidate.note}` : ""}
                    </span>
                  </div>
                  <button
                    type="button"
                    className="vp-tools-button"
                    aria-label={`Copy the candidate form ${candidate.form}`}
                    onClick={() => copyTextOut(
                      candidate.form,
                      `Copied “${candidate.form}”. Paste it wherever you need it.`,
                    )}
                  >
                    Copy
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
      {status !== "" && (
        <p className="vp-tools-status" role="status">{status}</p>
      )}
    </div>
  );
}

/* ---------------- Word company (collocationDepth) ---------------- */

function CollocationSection(props: { documentText: string }): JSX.Element {
  const [term, setTerm] = useState("");
  const [includeFunctionWords, setIncludeFunctionWords] = useState(false);
  const [status, setStatus] = useState("");

  const profile = useMemo(
    () => analyzeCollocations(props.documentText, { includeFunctionWords }),
    [props.documentText, includeFunctionWords],
  );
  const termReading = useMemo(
    () => (term.trim() === "" ? null : classifyCollocation(term.trim())),
    [term],
  );
  const collocates = useMemo(
    () => (term.trim() === ""
      ? null
      : collocatesFor(term.trim(), props.documentText, { includeFunctionWords })),
    [term, props.documentText, includeFunctionWords],
  );
  const kindLabel = (kind: CollocationKind): string =>
    COLLOCATION_KINDS.find((info) => info.kind === kind)?.label ?? kind;

  return (
    <section
      className="vp-tools-stack vp-tools-wave15-section"
      aria-label="Word company"
    >
      <SectionHeading
        title="Word company: which words keep company"
        explanation="Conventional pairings from a built-in table — heavy rain, make a decision, depend on — beside pairings this piece itself repeats. There is no freshness verdict and no suggested replacement: a hook built on a familiar pairing and a deliberately strange one are both craft choices the evidence describes."
      />
      {profile.wordCount === 0 ? (
        <p className="vp-tools-note">
          No words yet. As the piece grows, its pairings will be counted here,
          with the sample size stated so a handful of words is never dressed
          up as a pattern.
        </p>
      ) : (
        <>
          <div className="vp-tools-stats">
            <StatCard
              name="Words read"
              value={String(profile.wordCount)}
              explanation={`${profile.contentWordCount} content words, ${profile.uniqueWordCount} different words${profile.sampleStatus === "small-sample" ? "; a small sample, so readings are glimpses" : ""}${profile.truncatedByWordCap ? "; stopped at the word cap, counts cover the part read" : ""}.`}
            />
            <StatCard
              name="Table pairings found"
              value={String(profile.knownMatchCount)}
              explanation={`${profile.knownUniqueCount} different pairings from the built-in table. Absence from the table means only “not in this table” — English collocation is far larger than any table that ships in an app.`}
            />
            <StatCard
              name="Candidate pairs counted"
              value={String(profile.bigramTotal)}
              explanation={`${profile.uniqueBigramCount} different pairs; ${profile.repeatedBigramCount} repeat in this piece, ${profile.hapaxBigramCount} appear once. Most adjacent pairs are ordinary syntax, so candidates require content words.`}
            />
            <StatCard
              name="Repeated triples"
              value={String(profile.repeatedTrigramCount)}
              explanation={`${profile.trigramTotal} candidate three-word runs counted, ${profile.uniqueTrigramCount} different.`}
            />
          </div>
          {profile.summary.map((line) => (
            <p key={line} className="vp-tools-note">{line}</p>
          ))}

          <button
            type="button"
            className="vp-tools-choice"
            aria-pressed={includeFunctionWords}
            onClick={() => setIncludeFunctionWords((value) => !value)}
          >
            <span className="vp-tools-choice__name">
              Count pairs with small connecting words: {includeFunctionWords ? "on" : "off"}
            </span>
            <span className="vp-tools-choice__text">
              Pairs like “of the” beside content-word pairs. Table matches
              always count either way.
            </span>
          </button>

          <SectionHeading
            title="Pairings from the built-in table"
            explanation="Grouped by kind, with the forms as you wrote them. Idioms that also allow a literal reading are flagged — the phrase's presence is a fact, its reading is context's call."
          />
          {profile.knownMatches.length === 0 ? (
            <p className="vp-tools-note">
              No table pairings in this text. That describes the table's reach,
              not the writing.
            </p>
          ) : (
            <>
              <div className="vp-tools-chiprow">
                {profile.knownByKind.filter((kind) => kind.count > 0).map((kind) => (
                  <span key={kind.kind} className="vp-tools-tag">
                    {kind.label}: {kind.count} ({kind.uniqueCount} different)
                  </span>
                ))}
              </div>
              <ul className="vp-tools-list">
                {profile.knownMatches.slice(0, WAVE15_ROW_CAP).map((match) => (
                  <li key={match.phrase} className="vp-tools-row vp-tools-row--stack">
                    <span className="vp-tools-row__name">
                      “{match.phrase}” — {match.count} {match.count === 1 ? "time" : "times"} · {kindLabel(match.kind)}
                      {match.ambiguous ? " · literal reading also possible" : ""}
                    </span>
                    <span className="vp-tools-row__text">
                      {match.note} Seen as:{" "}
                      {match.formsSeen.map((form) => `“${form.form}” ×${form.count}`).join(", ")} ·{" "}
                      across {match.lineSpread} {match.lineSpread === 1 ? "line" : "lines"}.
                    </span>
                  </li>
                ))}
              </ul>
              {profile.knownMatchesTruncated && (
                <p className="vp-tools-note">More table pairings matched than are listed; counts above cover them all.</p>
              )}
            </>
          )}

          <SectionHeading
            title="Pairs this piece repeats"
            explanation="Candidate pairs by count. Exclusivity says how much the two words keep each other's company in this passage only — not in English at large."
          />
          {profile.topBigrams.length === 0 ? (
            <p className="vp-tools-note">No candidate pairs yet.</p>
          ) : (
            <ul className="vp-tools-list">
              {profile.topBigrams.slice(0, WAVE15_ROW_CAP).map((bigram) => (
                <li key={bigram.phrase} className="vp-tools-row vp-tools-row--stack">
                  <span className="vp-tools-row__name">
                    “{bigram.phrase}” — {bigram.count} {bigram.count === 1 ? "time" : "times"}
                    {bigram.known ? ` · table pairing (${kindLabel(bigram.known.kind)})` : ""}
                  </span>
                  <span className="vp-tools-row__text">
                    Across {bigram.lineSpread} {bigram.lineSpread === 1 ? "line" : "lines"}
                    {bigram.dice !== null
                      ? ` · exclusivity ${formatNumber(bigram.dice, 2)} of 1 in this passage`
                      : ""}
                    {bigram.shareAfterFirstWord !== null
                      ? ` · follows “${bigram.words[0]}” ${percentText(bigram.shareAfterFirstWord)} of its uses here`
                      : ""}
                    .
                  </span>
                </li>
              ))}
            </ul>
          )}

          {profile.associations.length > 0 && (
            <>
              <SectionHeading
                title="Words that travel together"
                explanation={`Pairs appearing near each other (within ${profile.windowSize} words) more than independent scatter predicts, in this passage alone. On small counts these measures swing, so the counts travel with them.`}
              />
              <ul className="vp-tools-list">
                {profile.associations.slice(0, 8).map((association) => (
                  <li key={`${association.left}-${association.right}`} className="vp-tools-row">
                    <div className="vp-tools-row__main">
                      <span className="vp-tools-row__name">
                        “{association.left}” … “{association.right}” — together{" "}
                        {association.cooccurrenceCount} times
                      </span>
                      <span className="vp-tools-row__text">
                        About {formatNumber(association.meanDistance)} words apart on
                        average, {association.adjacentCount} of them adjacent;
                        independent scatter predicts about{" "}
                        {formatNumber(association.expectedCount)}.
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            </>
          )}

          <SectionHeading
            title="Check one word or pairing"
            explanation="What company a word keeps in the table and in this piece. Word forms are counted as written — “decision” and “decisions” stay separate unless the table lists the variant."
          />
          <div className="vp-tools-field">
            <label className="vp-tools-label" htmlFor="vp-tools-collocation-term">
              Word or pairing
            </label>
            <input
              id="vp-tools-collocation-term"
              className="vp-tools-input"
              type="text"
              value={term}
              placeholder="For example “rain”, “decision”, or “heavy rain”"
              autoComplete="off"
              onChange={(event) => setTerm(event.target.value)}
            />
          </div>
          {termReading !== null && collocates !== null && (
            <div className="vp-tools-card">
              <span className="vp-tools-row__name">“{termReading.term}”</span>
              <p className="vp-tools-card__text">
                {termReading.known
                  ? `In the built-in table as “${termReading.known.phrase}” (${kindLabel(termReading.known.kind)}). ${termReading.known.note}${termReading.known.ambiguous ? " A literal reading is also possible." : ""}`
                  : termReading.structuralReading}
              </p>
              <p className="vp-tools-card__text">
                In this piece: {collocates.frequency}{" "}
                {collocates.frequency === 1 ? "occurrence" : "occurrences"}.
                {collocates.leftNeighbors.length > 0
                  ? ` Words before it: ${collocates.leftNeighbors.slice(0, 6).map((neighbor) => `“${neighbor.word}” ×${neighbor.count}`).join(", ")}.`
                  : ""}
                {collocates.rightNeighbors.length > 0
                  ? ` Words after it: ${collocates.rightNeighbors.slice(0, 6).map((neighbor) => `“${neighbor.word}” ×${neighbor.count}`).join(", ")}.`
                  : ""}
              </p>
              {collocates.knownPartners.length > 0 && (
                <div className="vp-tools-chiprow">
                  {collocates.knownPartners.slice(0, WAVE15_ROW_CAP).map((partner, index) => (
                    <span key={`${partner.phrase}-${partner.word}-${index}`} className="vp-tools-tag">
                      “{partner.phrase}” ({kindLabel(partner.kind)})
                    </span>
                  ))}
                </div>
              )}
              {collocates.caveats.map((line) => (
                <p key={line} className="vp-tools-card__text">{line}</p>
              ))}
            </div>
          )}

          {profile.caveats.map((line) => (
            <p key={line} className="vp-tools-note">{line}</p>
          ))}
          <p className="vp-tools-note">
            Collocation tables {COLLOCATION_TABLES_VERSION}, hand-authored
            guidance with review due {COLLOCATION_TABLES_REVIEW_DUE}. Varieties,
            regions, trades, and communities keep their own company; absence
            from the table is never a judgment on a pairing.
          </p>
          <button
            type="button"
            className="vp-tools-button vp-tools-button--wide"
            onClick={() => wave15Copy(
              profile.summary.join("\n"),
              "Word-company summary copied as plain text.",
              setStatus,
            )}
          >
            Copy word-company summary
          </button>
          {status !== "" && <p className="vp-tools-status" role="status">{status}</p>}
        </>
      )}
    </section>
  );
}

const WordsAPanel = memo(function WordsAPanel(props: { documentText: string; docType: string }): JSX.Element {
  return (
    <div className="vp-tools-stack">
      <MeaningFinder />
      <WordFinder documentText={props.documentText} />
      <WordFamilies documentText={props.documentText} />
      <CollocationSection documentText={props.documentText} />
    </div>
  );
});
export default WordsAPanel;
