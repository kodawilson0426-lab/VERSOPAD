/*
 * Word Lab bottom sheet (lane 3, M1; identity lane 4): rhyme search
 * over the native dictionary engine, saved words, and pronunciation
 * overrides. Presentation is "The Pad" (docs/BUILD-PAPER-IDENTITY.md
 * §7.6): the looked-up word is a serif headword on a ruled page,
 * modes are margin stamps (stamped = active), results are ruled page
 * entries, saved words sit in a margin bank. Styles live in
 * ./wordlab.css; behaviour and honesty rules are unchanged.
 *
 * Modes: M1 rhymes plus S1 thesaurus (synonym/antonym/related over the
 * lazily loaded bundled WordNet lexicon), alliteration, pattern, and
 * saved-word search. Thesaurus loading/failure/unknown-word states are
 * shown honestly; results are never invented.
 *
 * Honesty rules baked into the UI:
 * - Tap a result inserts it at the cursor when the canvas offers
 *   onInsertWord, otherwise copies it — and the sheet says which.
 * - When the dictionary isn't loaded, results/empty states say the
 *   native engine is required instead of guessing.
 * - Unknown query words return no results; the override editor is
 *   offered as the fix.
 */

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties } from "react";
import type {
  PronunciationOverrides,
  RhymeCandidate,
} from "../contract";
import {
  addSavedWordM1,
  deleteOverrideM1,
  listSavedWordsM1,
  removeSavedWordM1,
  rhymeSearchM1,
  setOverrideM1,
} from "./m1Bridge";
import { errorMessage, pluralize } from "./format";
import { useDialogFocusTrap } from "../creative/panelUi";
import {
  AlertIcon,
  CheckIcon,
  ChevronDownIcon,
  CloseIcon,
  StarIcon,
} from "../icons";
import "./wordlab.css";
import {
  WORD_LAB_MODES,
  findAlliterations,
  harvestVocabulary,
  isThesaurusMode,
  lexiconWords,
  loadWordNetLexicon,
  lookupThesaurusMode,
  mergePronunciationOverrides,
  rankRhymeCandidates,
  searchByPattern,
  searchSavedWords,
  slangEntry,
  slangOnsetOverrides,
  thesaurusSummary,
} from "../wordlab";
import type { LexiconIndex, WordLabMode } from "../wordlab";

/** Sheet modes: M1 rhymes plus the S1 word modes. */
export type WordLabSheetMode = "rhyme" | WordLabMode;

/*
 * Plain-language tab names (wave2 readability): the dictionary terms
 * (synonym/antonym/alliteration) move into the one-line explanation
 * under the tabs, so the tabs themselves say what you get.
 */
const MODE_LABELS: Record<WordLabSheetMode, string> = {
  rhyme: "Rhymes",
  synonym: "Same meaning",
  antonym: "Opposite",
  related: "Related words",
  alliteration: "Same start sound",
  pattern: "Word pattern",
  saved: "Saved words",
};

/** Short stamp-face labels; the full plain name stays the aria-label. */
const MODE_STAMP_LABELS: Record<WordLabSheetMode, string> = {
  rhyme: "Rhymes",
  synonym: "Same meaning",
  antonym: "Opposite",
  related: "Related",
  alliteration: "Same start",
  pattern: "Pattern",
  saved: "Saved",
};

/**
 * Margin-stamp glyphs: original single-weight line marks in the same
 * hand as src/icons.tsx (24 grid, 1.8 stroke, currentColor). Each
 * draws what the mode does — matching line-endings, near-equal waves,
 * arrows apart, linked nodes, a shared start bar, a wildcard over
 * slots — so the stamp reads before its label does.
 */
function StampIcon({ mode }: { mode: WordLabSheetMode }) {
  if (mode === "saved") return <StarIcon size={19} />;
  const paths: Record<Exclude<WordLabSheetMode, "saved">, string[]> = {
    rhyme: ["M4 8h10", "M4 16h10", "M19 5.5h-2.5v13H19"],
    synonym: [
      "M4 9c2.2-2.2 4.3 2.2 6.5 0s4.3 2.2 6.5 0",
      "M4 15.5c2.2-2.2 4.3 2.2 6.5 0s4.3 2.2 6.5 0",
    ],
    antonym: ["M11 12H4.5", "M8 7.5 4.5 12 8 16.5", "M13 12h6.5", "M16 7.5l3.5 4.5L16 16.5"],
    related: ["M7.5 7.5 16 9", "M8.5 9.5l2.5 6", "M16.5 11.5l-3 4.5"],
    alliteration: ["M5 4.5v15", "M9.5 7.5H20", "M9.5 12h7", "M9.5 16.5H19"],
    pattern: ["M7 3.5v7", "M3.5 7h7", "M4.6 4.6l4.8 4.8", "M9.4 4.6 4.6 9.4", "M14 17h6.5", "M3.5 20.5H10", "M14 20.5h6.5"],
  };
  return (
    <svg
      width={19}
      height={19}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden={true}
      focusable={false}
    >
      {paths[mode].map((d) => (
        <path key={d} d={d} />
      ))}
      {mode === "related" && (
        <>
          <circle cx="6" cy="6" r="2.4" />
          <circle cx="18" cy="8.5" r="2.4" />
          <circle cx="12" cy="18" r="2.4" />
        </>
      )}
    </svg>
  );
}

/** One plain sentence per mode, shown under the headline. */
const MODE_HELP: Record<WordLabSheetMode, string> = {
  rhyme: "Words that rhyme with yours, grouped by how close they sound.",
  synonym: "Words that mean almost the same thing (synonyms).",
  antonym: "Words that mean the opposite (antonyms).",
  related: "Words connected to yours in meaning — close, but not exact swaps.",
  alliteration:
    "Words that start with the same sound (alliteration) — good for punchy lines.",
  pattern:
    "Find words by their shape: * means any letters, ? means one letter, _ means one whole word.",
  saved: "Words you starred, so you can grab them again fast.",
};

/** Search-box label per mode, in the same plain words as the tabs. */
const MODE_FIELD_LABELS: Record<WordLabSheetMode, string> = {
  rhyme: "Rhyme with",
  synonym: "Same meaning as",
  antonym: "Opposite of",
  related: "Related to",
  alliteration: "Same start sound as",
  pattern: "Word pattern",
  saved: "Search your saved words",
};

/*
 * Rhyme results grouped by kind, closest first, so the list reads at
 * a glance instead of one long run of badges. Headings and badges use
 * plain words; the kind values themselves are unchanged.
 */
type RhymeKind = RhymeCandidate["kind"];
const RHYME_GROUPS: { kind: RhymeKind; heading: string; help: string }[] = [
  {
    kind: "perfect",
    heading: "Perfect rhymes",
    help: "The ending sounds match exactly.",
  },
  {
    kind: "multisyllabic",
    heading: "Multi-syllable rhymes",
    help: "Longer words that rhyme across more than one syllable.",
  },
  {
    kind: "slant",
    heading: "Near rhymes",
    help: "Close but not exact — often the freshest-sounding choice.",
  },
  {
    kind: "assonance",
    heading: "Vowel-sound matches",
    help: "Only the vowel sound matches; the ending consonants differ.",
  },
];
const RHYME_BADGE_LABELS: Record<RhymeKind, string> = {
  perfect: "Perfect",
  multisyllabic: "Multi-syllable",
  slant: "Near rhyme",
  assonance: "Vowel match",
};

/** Plain heading for a part-of-speech tag from the thesaurus. */
function posHeading(pos: string): string {
  switch (pos) {
    case "noun":
      return "Nouns";
    case "verb":
      return "Verbs";
    case "adjective":
      return "Adjectives";
    case "adverb":
      return "Adverbs";
    default:
      return pos ? pos.charAt(0).toUpperCase() + pos.slice(1) : "Words";
  }
}

/**
 * Group heading for one non-rhyme result, from its meta text:
 * thesaurus results group by part of speech, same-start-sound by how
 * close the match is, pattern results by word length.
 */
function modeGroupHeading(mode: WordLabSheetMode, meta: string): string {
  if (mode === "alliteration") {
    return meta.startsWith("same starting sound")
      ? "Same starting sound"
      : "Same first letter only";
  }
  if (mode === "pattern") return meta || "Words";
  if (mode === "saved") return "Your saved words";
  if (!meta) return "Words";
  return meta.split(" · ").map(posHeading).join(" + ");
}

/** Group results under headings, keeping the order they arrived in. */
function groupModeResults(
  mode: WordLabSheetMode,
  results: { word: string; meta: string }[],
): { heading: string; results: { word: string; meta: string }[] }[] {
  const groups = new Map<string, { word: string; meta: string }[]>();
  for (const result of results) {
    const heading = modeGroupHeading(mode, result.meta);
    const group = groups.get(heading);
    if (group) group.push(result);
    else groups.set(heading, [result]);
  }
  return [...groups.entries()].map(([heading, grouped]) => ({
    heading,
    results: grouped,
  }));
}

/* Presentation lives in ./wordlab.css (identity lane 4). The only
   inline style left is the entrance-stagger custom property. */

/** Entries mounted at once; the rest wait behind "Show more". */
const RESULT_PAGE = 40;

/** Related-word lists run past the lexicon default of 50 (WIRING §6). */
const THESAURUS_LIMIT = 120;

/** Phonetic onsets for built-in slang seed words (alliteration mode). */
const SLANG_ONSETS = slangOnsetOverrides();

interface WordLabProps {
  open: boolean;
  /** Selected word, else last line's end word, else "". */
  suggestedWord: string;
  strictness: number;
  onStrictnessChange: (value: number) => void;
  overrides: PronunciationOverrides;
  onOverridesChange: (overrides: PronunciationOverrides) => void;
  onClose: () => void;
  /**
   * Insert a chosen word at the editor cursor. When omitted, tapping a
   * result copies it instead (the M1 behavior).
   */
  onInsertWord?: (word: string) => void;
  /**
   * Open document text for harvested-vocabulary modes. Omit for private
   * documents — their plaintext stays out of word harvesting.
   */
  documentText?: string;
}

const ARPABET_VOWELS = new Set([
  "AA", "AE", "AH", "AO", "AW", "AY", "EH", "ER", "EY", "IH", "IY",
  "OW", "OY", "UH", "UW",
]);
const ARPABET_CONSONANTS = new Set([
  "B", "CH", "D", "DH", "F", "G", "HH", "JH", "K", "L", "M", "N",
  "NG", "P", "R", "S", "SH", "T", "TH", "V", "W", "Y", "Z", "ZH",
]);

/** Local ARPABET check so mistakes are caught before the bridge call. */
export function validatePhonemes(input: string): string | null {
  const tokens = input.trim().toUpperCase().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return "Enter at least one phoneme, e.g. K AE1 T.";
  let hasVowel = false;
  for (const token of tokens) {
    const match = /^([A-Z]+)([012])?$/.exec(token);
    if (!match) return `“${token}” isn’t a valid ARPABET phoneme.`;
    const [, base, stress] = match;
    if (ARPABET_VOWELS.has(base)) {
      hasVowel = true;
    } else if (ARPABET_CONSONANTS.has(base)) {
      if (stress !== undefined) {
        return `Stress digits go on vowels only — “${token}” is a consonant.`;
      }
    } else {
      return `“${token}” isn’t a valid ARPABET phoneme.`;
    }
  }
  if (!hasVowel) return "A pronunciation needs at least one vowel phoneme.";
  return null;
}

function strictnessLabel(value: number): string {
  if (value >= 0.85) return "Perfect rhymes only";
  if (value >= 0.5) return "Perfect + near rhymes";
  return "Perfect + near + vowel-sound matches";
}

async function copyToClipboard(text: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // WebView fallback: temporary textarea + execCommand.
    try {
      const area = document.createElement("textarea");
      area.value = text;
      area.style.position = "fixed";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand("copy");
      area.remove();
      return ok;
    } catch {
      return false;
    }
  }
}

type SearchState = "idle" | "loading" | "done" | "error";

export function WordLab({
  open,
  suggestedWord,
  strictness,
  onStrictnessChange,
  overrides,
  onOverridesChange,
  onClose,
  onInsertWord,
  documentText,
}: WordLabProps) {
  const [mode, setMode] = useState<WordLabSheetMode>("rhyme");
  const [submittedQuery, setSubmittedQuery] = useState("");
  const [lexiconState, setLexiconState] = useState<
    "idle" | "loading" | "loaded" | "failed"
  >("idle");
  const [lexiconIndex, setLexiconIndex] = useState<LexiconIndex | null>(null);
  const [lexiconEntryCount, setLexiconEntryCount] = useState(0);
  const lexiconLoadRef = useRef<Promise<void> | null>(null);
  const [query, setQuery] = useState("");
  const [minSyllables, setMinSyllables] = useState("");
  const [maxSyllables, setMaxSyllables] = useState("");
  const [minLength, setMinLength] = useState("");
  const [maxLength, setMaxLength] = useState("");
  const [searchState, setSearchState] = useState<SearchState>("idle");
  const [searchError, setSearchError] = useState<string | null>(null);
  const [results, setResults] = useState<RhymeCandidate[]>([]);
  const [dictionaryLoaded, setDictionaryLoaded] = useState<boolean | null>(
    null,
  );
  const [searchedWord, setSearchedWord] = useState("");

  const [savedWords, setSavedWords] = useState<string[]>([]);
  const [savedError, setSavedError] = useState<string | null>(null);
  const [savedLoading, setSavedLoading] = useState(false);

  const [copiedWord, setCopiedWord] = useState<string | null>(null);
  // Render cap: long result lists mount a page at a time (the full
  // count is always stated; "Show more" reveals the rest).
  const [visibleResults, setVisibleResults] = useState(RESULT_PAGE);
  const [copyError, setCopyError] = useState<string | null>(null);

  const [overrideWord, setOverrideWord] = useState("");
  const [overridePhonemes, setOverridePhonemes] = useState("");
  const [overrideError, setOverrideError] = useState<string | null>(null);
  const [overrideNotice, setOverrideNotice] = useState<string | null>(null);
  const [overrideBusy, setOverrideBusy] = useState(false);

  const searchSeqRef = useRef(0);
  const wasOpenRef = useRef(false);
  const queryInputRef = useRef<HTMLInputElement>(null);
  const sheetRef = useRef<HTMLElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  // J2: modal sheet — Tab cycles inside, Escape closes exactly this
  // layer, focus restores to the invoker. Initial focus is the close
  // button (Settings/Help pattern), not the query input, so opening
  // the sheet does not pop the keyboard unasked.
  useDialogFocusTrap({
    active: open,
    containerRef: sheetRef,
    onEscape: onClose,
    initialFocusRef: closeRef,
  });

  const parseOptionalInt = (value: string): number | undefined => {
    const trimmed = value.trim();
    if (!trimmed) return undefined;
    const parsed = Number.parseInt(trimmed, 10);
    return Number.isNaN(parsed) || parsed < 0 ? undefined : parsed;
  };

  const runSearch = useCallback(
    async (word: string) => {
      const clean = word.trim().toLowerCase();
      if (!clean) {
        setSearchError("Type a word to find rhymes for.");
        setSearchState("error");
        return;
      }
      const minSyl = parseOptionalInt(minSyllables);
      const maxSyl = parseOptionalInt(maxSyllables);
      const minLen = parseOptionalInt(minLength);
      const maxLen = parseOptionalInt(maxLength);
      if (minSyl !== undefined && maxSyl !== undefined && minSyl > maxSyl) {
        setSearchError("Fewest syllables can’t be more than most syllables.");
        setSearchState("error");
        return;
      }
      if (minLen !== undefined && maxLen !== undefined && minLen > maxLen) {
        setSearchError("Fewest letters can’t be more than most letters.");
        setSearchState("error");
        return;
      }
      const seq = ++searchSeqRef.current;
      setSearchState("loading");
      setSearchError(null);
      try {
        const outcome = await rhymeSearchM1({
          word: clean,
          strictness,
          limit: 50,
          minSyllables: minSyl,
          maxSyllables: maxSyl,
          minLength: minLen,
          maxLength: maxLen,
          // Built-in slang seed under the writer's own overrides, so
          // words CMUdict lacks (finna, bruh, flexin...) are known
          // queries and can also appear as rhyme candidates. A user
          // override for the same word always wins.
          overrides: mergePronunciationOverrides(overrides),
        });
        if (seq !== searchSeqRef.current) return;
        setResults(rankRhymeCandidates(outcome.results));
        setDictionaryLoaded(outcome.dictionaryLoaded);
        setSearchedWord(clean);
        setSearchState("done");
      } catch (error) {
        if (seq !== searchSeqRef.current) return;
        setSearchError(errorMessage(error));
        setSearchState("error");
      }
    },
    [maxLength, maxSyllables, minLength, minSyllables, overrides, strictness],
  );

  /* ---------- Thesaurus / word modes (S1, lazy WordNet) ---------- */

  const ensureLexicon = useCallback(() => {
    if (lexiconLoadRef.current) return;
    setLexiconState("loading");
    lexiconLoadRef.current = loadWordNetLexicon()
      .then((result) => {
        if (result.loaded) {
          setLexiconIndex(result.index);
          setLexiconEntryCount(result.entryCount);
          setLexiconState("loaded");
        } else {
          // Honest failure, no fake results; a retry re-calls the loader
          // (failures are not cached in wordnet.ts).
          lexiconLoadRef.current = null;
          setLexiconState("failed");
        }
      })
      .catch(() => {
        lexiconLoadRef.current = null;
        setLexiconState("failed");
      });
  }, []);

  const switchMode = useCallback(
    (next: WordLabSheetMode) => {
      setMode(next);
      setVisibleResults(RESULT_PAGE);
      setSubmittedQuery(query.trim().toLowerCase());
      if (next !== "rhyme" && next !== "saved") ensureLexicon();
    },
    [ensureLexicon, query],
  );

  const harvestedWords = useMemo(
    () =>
      documentText
        ? harvestVocabulary(documentText, { limit: 500 }).map((entry) => entry.word)
        : [],
    [documentText],
  );

  const lexiconWordList = useMemo(
    () => (lexiconIndex ? lexiconWords(lexiconIndex) : null),
    [lexiconIndex],
  );

  const modeResults = useMemo((): { word: string; meta: string }[] => {
    const q = submittedQuery.trim().toLowerCase();
    if (mode === "rhyme" || (!q && mode !== "saved")) return [];
    if (isThesaurusMode(mode)) {
      if (!lexiconIndex) return [];
      return lookupThesaurusMode(lexiconIndex, mode, q, {
        limit: THESAURUS_LIMIT,
      }).map((result) => ({
        word: result.word,
        meta: result.pos.join(" · "),
      }));
    }
    if (mode === "alliteration") {
      const words = lexiconWordList ?? [...savedWords, ...harvestedWords];
      return findAlliterations(q, words, {
        limit: THESAURUS_LIMIT,
        onsetOverrides: SLANG_ONSETS,
      }).map(
        (result) => ({
          word: result.word,
          meta:
            result.score >= 1
              ? `same starting sound (${result.onset})`
              : "same first letter",
        }),
      );
    }
    if (mode === "pattern") {
      const words = lexiconWordList ?? [...savedWords, ...harvestedWords];
      return searchByPattern(q, words, { limit: THESAURUS_LIMIT }).map(
        (word) => ({ word, meta: `${word.length} letters` }),
      );
    }
    // saved
    return searchSavedWords(q, savedWords, { limit: THESAURUS_LIMIT }).map(
      (word) => ({ word, meta: "" }),
    );
  }, [harvestedWords, lexiconIndex, lexiconWordList, mode, savedWords, submittedQuery]);

  const thesaurusKnown = useMemo(() => {
    if (!lexiconIndex || mode === "rhyme" || !isThesaurusMode(mode)) {
      return null;
    }
    const q = submittedQuery.trim().toLowerCase();
    if (!q) return null;
    return thesaurusSummary(lexiconIndex, q, { limit: 1 }).known;
  }, [lexiconIndex, mode, submittedQuery]);

  // On open: seed from the suggested word, load saved words, search.
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const seed = suggestedWord.trim().toLowerCase();
      setQuery(seed);
      setSubmittedQuery(seed);
      setOverrideWord(seed);
      setOverridePhonemes(
        seed ? (overrides[seed] ?? slangEntry(seed)?.phonemes ?? "") : "",
      );
      setOverrideError(null);
      setOverrideNotice(null);
      setCopyError(null);
      setCopiedWord(null);
      setSavedLoading(true);
      setSavedError(null);
      listSavedWordsM1()
        .then(setSavedWords)
        .catch((error: unknown) => setSavedError(errorMessage(error)))
        .finally(() => setSavedLoading(false));
      if (seed) void runSearch(seed);
      else {
        setSearchState("idle");
        setResults([]);
        setSearchedWord("");
      }
    }
    wasOpenRef.current = open;
    // runSearch/overrides intentionally read at open time only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Re-search (debounced) when strictness changes after a search.
  const strictnessRef = useRef(strictness);
  useEffect(() => {
    if (!open || strictnessRef.current === strictness) {
      strictnessRef.current = strictness;
      return;
    }
    strictnessRef.current = strictness;
    if (!searchedWord) return;
    const timer = window.setTimeout(() => void runSearch(searchedWord), 350);
    return () => window.clearTimeout(timer);
  }, [open, runSearch, searchedWord, strictness]);

  if (!open) return null;

  const savedSet = new Set(savedWords.map((w) => w.toLowerCase()));

  const toggleSaved = async (word: string) => {
    const clean = word.toLowerCase();
    setSavedError(null);
    try {
      const words = savedSet.has(clean)
        ? await removeSavedWordM1(clean)
        : await addSavedWordM1(clean);
      setSavedWords(words);
    } catch (error) {
      setSavedError(errorMessage(error));
    }
  };

  const handleCopy = async (word: string) => {
    setCopyError(null);
    if (await copyToClipboard(word)) {
      setCopiedWord(word);
      window.setTimeout(() => setCopiedWord((w) => (w === word ? null : w)), 1800);
    } else {
      setCopyError(`Couldn’t copy “${word}” — long-press to copy it manually.`);
    }
  };

  /** Tap a result: insert at cursor when the canvas offers it, else copy. */
  const handlePick = (word: string) => {
    if (onInsertWord) {
      onInsertWord(word);
      onClose();
    } else {
      void handleCopy(word);
    }
  };

  const handleSaveOverride = async () => {
    const word = overrideWord.trim().toLowerCase();
    if (!/^[a-z]+('[a-z]+)*$/.test(word)) {
      setOverrideError("Enter one word (letters and internal apostrophes).");
      return;
    }
    const phonemeError = validatePhonemes(overridePhonemes);
    if (phonemeError) {
      setOverrideError(phonemeError);
      return;
    }
    const phonemes = overridePhonemes.trim().toUpperCase().replace(/\s+/g, " ");
    setOverrideBusy(true);
    setOverrideError(null);
    setOverrideNotice(null);
    try {
      const next = await setOverrideM1(word, phonemes);
      onOverridesChange(next);
      setOverrideNotice(`Pronunciation saved for “${word}”.`);
      if (searchedWord === word) void runSearch(word);
    } catch (error) {
      setOverrideError(errorMessage(error));
    } finally {
      setOverrideBusy(false);
    }
  };

  const handleDeleteOverride = async () => {
    const word = overrideWord.trim().toLowerCase();
    if (!word) return;
    setOverrideBusy(true);
    setOverrideError(null);
    setOverrideNotice(null);
    try {
      const next = await deleteOverrideM1(word);
      onOverridesChange(next);
      const seed = slangEntry(word);
      setOverridePhonemes(seed?.phonemes ?? "");
      setOverrideNotice(
        seed
          ? `Your pronunciation for “${word}” was removed; the built-in slang one applies again.`
          : `Pronunciation override removed for “${word}”.`,
      );
    } catch (error) {
      setOverrideError(errorMessage(error));
    } finally {
      setOverrideBusy(false);
    }
  };

  const existingOverride = overrides[overrideWord.trim().toLowerCase()];
  const seedEntry = slangEntry(overrideWord.trim().toLowerCase());

  /* ---------- Headline word (dictionary headword entry) ---------- */
  const headword = (
    mode === "rhyme" ? searchedWord || query : submittedQuery || query
  ).trim();
  const headKey = headword.toLowerCase();
  const headPronunciation =
    overrides[headKey] ?? slangEntry(headKey)?.phonemes ?? null;
  const headGloss = slangEntry(headKey)?.gloss ?? null;
  const headCount =
    mode === "rhyme"
      ? searchState === "done"
        ? results.length
        : null
      : modeResults.length > 0
        ? modeResults.length
        : null;

  /* ---------- Result paging: mount a page, state the whole count --- */
  let rhymeBudget = visibleResults;
  const rhymeGroups = RHYME_GROUPS.map((group) => {
    const all = results.filter((result) => result.kind === group.kind);
    const shown = all.slice(0, Math.max(0, rhymeBudget));
    rhymeBudget -= shown.length;
    return { ...group, total: all.length, shown };
  }).filter((group) => group.shown.length > 0);

  let modeBudget = visibleResults;
  const modeGroups = groupModeResults(mode, modeResults)
    .map((group) => {
      const shown = group.results.slice(0, Math.max(0, modeBudget));
      modeBudget -= shown.length;
      return { heading: group.heading, total: group.results.length, shown };
    })
    .filter((group) => group.shown.length > 0);

  const phonemeCheck = overridePhonemes.trim()
    ? validatePhonemes(overridePhonemes)
    : null;

  const starButton = (word: string) => {
    const isSaved = savedSet.has(word.toLowerCase());
    return (
      <button
        type="button"
        className={
          "vp-icon-btn vp-wordlab__star" +
          (isSaved ? " vp-wordlab__star--saved" : "")
        }
        onClick={() => void toggleSaved(word)}
        aria-pressed={isSaved}
        aria-label={
          isSaved
            ? `Remove ${word} from saved words`
            : `Save ${word}`
        }
      >
        <StarIcon size={20} filled={isSaved} />
      </button>
    );
  };

  const pickHint = (word: string) =>
    copiedWord === word ? (
      <span className="vp-wordlab__copied">
        <CheckIcon size={15} /> Copied
      </span>
    ) : (
      <span className="vp-wordlab__copy-hint">
        {onInsertWord ? "Insert" : "Copy"}
      </span>
    );

  const showMore = (total: number) =>
    total > visibleResults ? (
      <button
        type="button"
        className="vp-wl__more"
        onClick={() => setVisibleResults((count) => count + RESULT_PAGE)}
      >
        Show more words ({total - visibleResults} more)
      </button>
    ) : null;

  return (
    <div className="vp-sheet-backdrop" onClick={onClose}>
      <section
        ref={sheetRef}
        className="vp-sheet vp-wordlab-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Word Lab"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="vp-sheet__grab" aria-hidden={true} />
        <header className="vp-sheet__header vp-wl__header">
          <h2 className="vp-wl__title">Word Lab</h2>
          <span className="vp-wl__subtitle">
            Find the right word for your line
          </span>
          <button
            ref={closeRef}
            type="button"
            className="vp-icon-btn vp-wl__close"
            onClick={onClose}
            aria-label="Close Word Lab"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="vp-sheet__scroll vp-wl__scroll">
          <div className="vp-wl__layout">
            {/* Margin: mode stamps + saved-words bank. */}
            <div className="vp-wl__margin">
              <div
                role="tablist"
                aria-label="Word Lab mode"
                aria-orientation="vertical"
                className="vp-wl__stamps"
              >
                {(["rhyme", ...WORD_LAB_MODES] as WordLabSheetMode[]).map(
                  (entry) => (
                    <button
                      key={entry}
                      type="button"
                      role="tab"
                      aria-selected={mode === entry}
                      aria-label={MODE_LABELS[entry]}
                      onClick={() => switchMode(entry)}
                      className={
                        "vp-wl__stamp vp-pressable" +
                        (mode === entry ? " vp-wl__stamp--active" : "")
                      }
                    >
                      <StampIcon mode={entry} />
                      <span>{MODE_STAMP_LABELS[entry]}</span>
                    </button>
                  ),
                )}
              </div>

              <section aria-label="Saved words bank">
                <h3 className="vp-wl__margin-label">
                  Saved bank{" "}
                  <span className="vp-wl__bank-count">
                    {savedWords.length}
                  </span>
                </h3>
                {savedError && (
                  <p className="vp-wordlab__error" role="alert">
                    {savedError}
                  </p>
                )}
                {savedLoading ? (
                  <p className="vp-wl__bank-note">Loading saved words…</p>
                ) : savedWords.length === 0 ? (
                  <p className="vp-wl__bank-note">
                    Star any word to bank it here in the margin.
                  </p>
                ) : (
                  <ul className="vp-wl__bank">
                    {savedWords.map((word) => (
                      <li key={word} className="vp-wl__bank-entry">
                        <button
                          type="button"
                          className="vp-wl__bank-word"
                          onClick={() => {
                            setQuery(word);
                            setSubmittedQuery(word);
                            setVisibleResults(RESULT_PAGE);
                            if (mode === "rhyme") void runSearch(word);
                          }}
                          aria-label={
                            mode === "rhyme"
                              ? `Find rhymes for ${word}`
                              : mode === "saved"
                                ? `Show ${word} in saved words`
                                : `Look up ${word}: ${MODE_LABELS[mode]}`
                          }
                        >
                          {word}
                        </button>
                        <button
                          type="button"
                          className="vp-wl__bank-remove"
                          onClick={() => void toggleSaved(word)}
                          aria-label={`Remove ${word} from saved words`}
                        >
                          <StarIcon size={19} filled={true} />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </section>
            </div>

            {/* Page: headline, search, entries, teach. */}
            <div className="vp-wl__page">
              <div className="vp-wl__headline">
                <p
                  className={
                    "vp-wl__headword" +
                    (headword ? "" : " vp-wl__headword--empty")
                  }
                >
                  {headword || "Headword"}
                </p>
                <p className="vp-wl__headmeta">
                  {MODE_LABELS[mode].toUpperCase()}
                  {headPronunciation && (
                    <>
                      {" · "}
                      <code>{headPronunciation}</code>
                    </>
                  )}
                  {headGloss && <> · {headGloss}</>}
                  {headCount !== null && (
                    <>
                      {" · "}
                      {headCount} {pluralize(headCount, "word")}
                    </>
                  )}
                </p>
              </div>
              <p className="vp-wl__help">{MODE_HELP[mode]}</p>

              <form
                className="vp-wordlab__search"
                onSubmit={(event) => {
                  event.preventDefault();
                  setVisibleResults(RESULT_PAGE);
                  if (mode === "rhyme") void runSearch(query);
                  else {
                    setSubmittedQuery(query.trim().toLowerCase());
                    if (mode !== "saved") ensureLexicon();
                  }
                }}
              >
                <label className="vp-field">
                  <span className="vp-field__label">
                    {MODE_FIELD_LABELS[mode]}
                  </span>
                  <input
                    ref={queryInputRef}
                    className="vp-input"
                    value={query}
                    onChange={(event) => setQuery(event.target.value)}
                    placeholder={
                      mode === "pattern"
                        ? "e.g. br*ken or _ of _"
                        : "e.g. night"
                    }
                    autoComplete="off"
                    autoCapitalize="none"
                    enterKeyHint="search"
                  />
                </label>
                <button
                  type="submit"
                  className="vp-btn vp-btn--primary"
                  disabled={searchState === "loading"}
                >
                  {searchState === "loading" ? "Searching…" : "Search"}
                </button>
              </form>
              {suggestedWord &&
                query.trim().toLowerCase() !==
                  suggestedWord.toLowerCase() && (
                  <button
                    type="button"
                    className="vp-wordlab__suggested"
                    onClick={() => {
                      setQuery(suggestedWord);
                      setSubmittedQuery(suggestedWord.trim().toLowerCase());
                      setVisibleResults(RESULT_PAGE);
                      if (mode === "rhyme") void runSearch(suggestedWord);
                    }}
                  >
                    Use “{suggestedWord}” from your last line
                  </button>
                )}

              {mode === "rhyme" && (
                <>
                  <details className="vp-wl__controls">
                    <summary className="vp-wl__controls-summary">
                      <span className="vp-wl__controls-label">How close</span>
                      <span className="vp-wl__controls-value">
                        {strictnessLabel(strictness)} · narrow it down
                      </span>
                      <ChevronDownIcon
                        size={18}
                        className="vp-wl__controls-chevron"
                      />
                    </summary>
                    <div className="vp-wl__controls-body">
                      <label className="vp-field vp-field--slider">
                        <span className="vp-field__label">
                          How close must rhymes be? —{" "}
                          {strictnessLabel(strictness)}
                        </span>
                        <input
                          type="range"
                          min={0}
                          max={1}
                          step={0.05}
                          value={strictness}
                          onChange={(event) =>
                            onStrictnessChange(Number(event.target.value))
                          }
                          aria-label={`How close rhymes must be — ${strictnessLabel(strictness)}`}
                        />
                      </label>
                      <p className="vp-wl__help">
                        Slide right for exact rhymes only, left to also
                        allow near rhymes and vowel-sound matches.
                      </p>
                      <div className="vp-wordlab__filters">
                        {(
                          [
                            ["Fewest syllables", minSyllables, setMinSyllables],
                            ["Most syllables", maxSyllables, setMaxSyllables],
                            ["Fewest letters", minLength, setMinLength],
                            ["Most letters", maxLength, setMaxLength],
                          ] as const
                        ).map(([label, value, setter]) => (
                          <label key={label} className="vp-field vp-field--number">
                            <span className="vp-field__label">{label}</span>
                            <input
                              className="vp-input"
                              type="number"
                              inputMode="numeric"
                              min={0}
                              max={30}
                              value={value}
                              onChange={(event) => setter(event.target.value)}
                              placeholder="Any"
                            />
                          </label>
                        ))}
                      </div>
                      <button
                        type="button"
                        className="vp-btn"
                        onClick={() => {
                          setVisibleResults(RESULT_PAGE);
                          void runSearch(query);
                        }}
                        disabled={searchState === "loading"}
                      >
                        Search with these filters
                      </button>
                    </div>
                  </details>

                  {dictionaryLoaded === false && searchState === "done" && (
                    <div className="vp-banner vp-banner--info" role="status">
                      <span className="vp-banner__icon">
                        <AlertIcon />
                      </span>
                      <span className="vp-banner__text">
                        The pronunciation dictionary isn’t loaded in this
                        build, so rhyme search can’t run yet. Syllable
                        counts are estimates until it is.
                      </span>
                    </div>
                  )}

                  {searchState === "error" && searchError && (
                    <div className="vp-banner" role="alert">
                      <span className="vp-banner__icon">
                        <AlertIcon />
                      </span>
                      <span className="vp-banner__text">{searchError}</span>
                      <button
                        type="button"
                        className="vp-btn vp-btn--ghost"
                        onClick={() => void runSearch(query)}
                      >
                        Retry
                      </button>
                    </div>
                  )}

                  {copyError && (
                    <p className="vp-wordlab__error" role="alert">
                      {copyError}
                    </p>
                  )}

                  <div aria-live="polite">
                    {searchState === "loading" && (
                      <p className="vp-wordlab__status">
                        Searching the dictionary…
                      </p>
                    )}
                    {searchState === "idle" && (
                      <p className="vp-wordlab__status">
                        Type a word — or end a line and open Word Lab to
                        search its last word.
                      </p>
                    )}
                    {searchState === "done" &&
                      results.length === 0 &&
                      dictionaryLoaded !== false && (
                        <p className="vp-wordlab__status">
                          No rhymes found for “{searchedWord}” this close.
                          Try sliding “How close” to the left — or, if it’s
                          a name or slang, teach its pronunciation below.
                        </p>
                      )}
                    {searchState === "done" && results.length > 0 && (
                      <>
                        <p className="vp-wordlab__status">
                          {results.length}{" "}
                          {pluralize(results.length, "rhyme")} for “
                          {searchedWord}”, grouped by how close they sound —
                          tap a word to{" "}
                          {onInsertWord
                            ? "insert it at the cursor"
                            : "copy it"}
                          , tap the star to save it. Stress numbers show
                          strong (1), lighter (2) and weak (0) syllables.
                        </p>
                        {rhymeGroups.map((group) => (
                          <section
                            key={group.kind}
                            className="vp-wl__group"
                            aria-label={group.heading}
                          >
                            <h3 className="vp-wl__group-heading">
                              {group.heading}
                              <span className="vp-wl__group-count">
                                {group.total}{" "}
                                {pluralize(group.total, "word")}
                              </span>
                            </h3>
                            <p className="vp-wl__group-help">{group.help}</p>
                            <ul className="vp-wordlab__results">
                              {group.shown.map((result, resultIndex) => (
                                <li
                                  key={result.word}
                                  className="vp-wordlab__result vp-anim-card-in"
                                  style={
                                    {
                                      "--vp-i": resultIndex,
                                    } as CSSProperties
                                  }
                                >
                                  <button
                                    type="button"
                                    className="vp-wordlab__result-main"
                                    onClick={() => handlePick(result.word)}
                                    aria-label={
                                      onInsertWord
                                        ? `Insert ${result.word}`
                                        : `Copy ${result.word}`
                                    }
                                  >
                                    <span className="vp-wordlab__word">
                                      {result.word}
                                    </span>
                                    <span className="vp-wordlab__meta">
                                      {result.syllables}{" "}
                                      {pluralize(result.syllables, "syllable")}
                                      {result.stress
                                        ? ` · stress ${result.stress}`
                                        : ""}
                                    </span>
                                    <span
                                      className={`vp-kind-badge vp-kind-badge--${result.kind}`}
                                    >
                                      {RHYME_BADGE_LABELS[result.kind]}
                                    </span>
                                    {pickHint(result.word)}
                                  </button>
                                  {starButton(result.word)}
                                </li>
                              ))}
                            </ul>
                          </section>
                        ))}
                        {showMore(results.length)}
                      </>
                    )}
                  </div>
                </>
              )}

              {mode !== "rhyme" && (
                <div aria-live="polite">
                  {(isThesaurusMode(mode) ||
                    mode === "alliteration" ||
                    mode === "pattern") &&
                    lexiconState === "loading" && (
                      <p className="vp-wordlab__status">
                        Loading the word list (bundled with the app)…
                      </p>
                    )}
                  {(isThesaurusMode(mode) ||
                    mode === "alliteration" ||
                    mode === "pattern") &&
                    lexiconState === "failed" && (
                      <div className="vp-banner" role="alert">
                        <span className="vp-banner__icon">
                          <AlertIcon />
                        </span>
                        <span className="vp-banner__text">
                          The word list couldn’t be loaded, so{" "}
                          {isThesaurusMode(mode)
                            ? "this mode has no results to show"
                            : "this mode is searching only your saved and document words"}
                          . Nothing is guessed.
                        </span>
                        <button
                          type="button"
                          className="vp-btn vp-btn--ghost"
                          onClick={ensureLexicon}
                        >
                          Retry
                        </button>
                      </div>
                    )}
                  {lexiconState === "loaded" && isThesaurusMode(mode) && (
                    <p className="vp-wordlab__status">
                      Word list ready — {lexiconEntryCount.toLocaleString()}{" "}
                      words (Princeton WordNet 3.1).
                    </p>
                  )}
                  {!submittedQuery.trim() && mode !== "saved" && (
                    <p className="vp-wordlab__status">
                      {mode === "pattern"
                        ? "Type a pattern like br*ken, h??rt, or _ of _."
                        : "Type a word to look up."}
                    </p>
                  )}
                  {submittedQuery.trim() &&
                    thesaurusKnown === false &&
                    lexiconState === "loaded" && (
                      <p className="vp-wordlab__status">
                        “{submittedQuery.trim()}” isn’t in the word list, so
                        there’s nothing to show — results are never made
                        up.
                      </p>
                    )}
                  {submittedQuery.trim() &&
                    thesaurusKnown !== false &&
                    modeResults.length === 0 &&
                    lexiconState !== "loading" &&
                    !(isThesaurusMode(mode) && lexiconState === "failed") && (
                      <p className="vp-wordlab__status">
                        No matches for “{submittedQuery.trim()}” under{" "}
                        {MODE_LABELS[mode]}. Try another word.
                      </p>
                    )}
                  {modeResults.length > 0 && (
                    <>
                      <p className="vp-wordlab__status">
                        {modeResults.length}{" "}
                        {pluralize(modeResults.length, "word")}
                        {submittedQuery.trim()
                          ? ` for “${submittedQuery.trim()}”`
                          : ""}
                        , grouped below — tap a word to{" "}
                        {onInsertWord ? "insert it at the cursor" : "copy it"}
                        , tap the star to save it.
                      </p>
                      {modeGroups.map((group) => (
                        <section
                          key={group.heading}
                          className="vp-wl__group"
                          aria-label={group.heading}
                        >
                          <h3 className="vp-wl__group-heading">
                            {group.heading}
                            <span className="vp-wl__group-count">
                              {group.total} {pluralize(group.total, "word")}
                            </span>
                          </h3>
                          <ul className="vp-wordlab__results">
                            {group.shown.map((result, resultIndex) => (
                              <li
                                key={result.word}
                                className="vp-wordlab__result vp-anim-card-in"
                                style={
                                  { "--vp-i": resultIndex } as CSSProperties
                                }
                              >
                                <button
                                  type="button"
                                  className="vp-wordlab__result-main"
                                  onClick={() => handlePick(result.word)}
                                  aria-label={
                                    onInsertWord
                                      ? `Insert ${result.word}`
                                      : `Copy ${result.word}`
                                  }
                                >
                                  <span className="vp-wordlab__word">
                                    {result.word}
                                  </span>
                                  {result.meta &&
                                    (mode === "alliteration" ||
                                      mode === "pattern") && (
                                      <span className="vp-wordlab__meta">
                                        {result.meta}
                                      </span>
                                    )}
                                  {pickHint(result.word)}
                                </button>
                                {starButton(result.word)}
                              </li>
                            ))}
                          </ul>
                        </section>
                      ))}
                      {showMore(modeResults.length)}
                    </>
                  )}
                </div>
              )}

              <section
                className="vp-wordlab__section vp-anim-panel-in"
                aria-label="Pronunciation override"
              >
                <h3 className="vp-wordlab__heading">
                  Teach a pronunciation
                </h3>
                <p className="vp-wordlab__status">
                  For names and slang the dictionary misses, so rhymes can
                  find them. Common slang (finna, bruh, flexin…) is built
                  in; teach anything else here. Spell the sounds with
                  ARPABET codes, with a stress number on each vowel — e.g.{" "}
                  <code>K AE1 T</code> for “cat”. Your pronunciation always
                  wins over the built-in one.
                </p>
                <p className="vp-wl__teach-legend">
                  STRESS 1 STRONG · 2 LIGHTER · 0 WEAK
                </p>
                <div className="vp-wordlab__override-fields">
                  <label className="vp-field">
                    <span className="vp-field__label">Word</span>
                    <input
                      className="vp-input"
                      value={overrideWord}
                      onChange={(event) => {
                        setOverrideWord(event.target.value);
                        const key = event.target.value.trim().toLowerCase();
                        const existing =
                          overrides[key] ?? slangEntry(key)?.phonemes;
                        if (existing) setOverridePhonemes(existing);
                      }}
                      placeholder="e.g. koda"
                      autoComplete="off"
                      autoCapitalize="none"
                    />
                  </label>
                  <label className="vp-field">
                    <span className="vp-field__label">
                      Sounds (ARPABET codes)
                    </span>
                    <input
                      className="vp-input vp-input--mono"
                      value={overridePhonemes}
                      onChange={(event) =>
                        setOverridePhonemes(event.target.value)
                      }
                      placeholder="K OW1 D AH0"
                      autoComplete="off"
                      autoCapitalize="characters"
                      aria-invalid={phonemeCheck !== null}
                    />
                  </label>
                </div>
                {overridePhonemes.trim() &&
                  (phonemeCheck ? (
                    <p
                      className="vp-wl__phoneme-check vp-wl__phoneme-check--bad"
                      role="status"
                    >
                      <AlertIcon size={16} /> {phonemeCheck}
                    </p>
                  ) : (
                    <p
                      className="vp-wl__phoneme-check vp-wl__phoneme-check--ok"
                      role="status"
                    >
                      <CheckIcon size={16} /> Sounds check out — ready to
                      save.
                    </p>
                  ))}
                {existingOverride && (
                  <p className="vp-wordlab__status">
                    Your pronunciation: <code>{existingOverride}</code>
                    {seedEntry
                      ? ` (built-in slang: ${seedEntry.phonemes} — ${seedEntry.gloss}; deleting yours returns to it)`
                      : ""}
                  </p>
                )}
                {!existingOverride && seedEntry && (
                  <p className="vp-wordlab__status">
                    Built-in slang pronunciation:{" "}
                    <code>{seedEntry.phonemes}</code> — {seedEntry.gloss}.
                    Edit and save to make it yours.
                  </p>
                )}
                {overrideError && (
                  <p className="vp-wordlab__error" role="alert">
                    {overrideError}
                  </p>
                )}
                {overrideNotice && (
                  <p className="vp-wordlab__notice" role="status">
                    {overrideNotice}
                  </p>
                )}
                <div className="vp-wordlab__override-actions">
                  <button
                    type="button"
                    className="vp-btn vp-btn--primary"
                    onClick={() => void handleSaveOverride()}
                    disabled={overrideBusy}
                  >
                    {overrideBusy ? "Saving…" : "Save pronunciation"}
                  </button>
                  {existingOverride && (
                    <button
                      type="button"
                      className="vp-btn vp-btn--danger"
                      onClick={() => void handleDeleteOverride()}
                      disabled={overrideBusy}
                    >
                      Delete my pronunciation
                    </button>
                  )}
                </div>
              </section>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
