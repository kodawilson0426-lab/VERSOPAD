/*
 * Word Lab bottom sheet (lane 3, M1): rhyme search over the native
 * dictionary engine, saved words, and pronunciation overrides.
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
import { AlertIcon, CheckIcon, CloseIcon, CopyIcon, StarIcon } from "../icons";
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

const MODE_LABELS: Record<WordLabSheetMode, string> = {
  rhyme: "Rhymes",
  synonym: "Synonyms",
  antonym: "Antonyms",
  related: "Related",
  alliteration: "Alliteration",
  pattern: "Pattern",
  saved: "Saved",
};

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
  if (value >= 0.5) return "Perfect + slant";
  return "Perfect + slant + assonance";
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
        setSearchError("Minimum syllables can’t be more than maximum syllables.");
        setSearchState("error");
        return;
      }
      if (minLen !== undefined && maxLen !== undefined && minLen > maxLen) {
        setSearchError("Minimum length can’t be more than maximum length.");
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
          meta: result.score >= 1 ? `onset ${result.onset}` : "same first letter",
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
      (word) => ({ word, meta: "saved" }),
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

  return (
    <div className="vp-sheet-backdrop" onClick={onClose}>
      <section
        ref={sheetRef}
        className="vp-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Word Lab"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="vp-sheet__grab" aria-hidden={true} />
        <header className="vp-sheet__header">
          <h2 className="vp-sheet__title">Word Lab</h2>
          <span className="vp-sheet__subtitle">Rhymes, thesaurus, and word play</span>
          <button
            ref={closeRef}
            type="button"
            className="vp-icon-btn"
            onClick={onClose}
            aria-label="Close Word Lab"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="vp-sheet__scroll">
          <div
            role="tablist"
            aria-label="Word Lab mode"
            style={{ display: "flex", gap: 6, flexWrap: "wrap", marginBottom: 12 }}
          >
            {(["rhyme", ...WORD_LAB_MODES] as WordLabSheetMode[]).map((entry) => (
              <button
                key={entry}
                type="button"
                role="tab"
                aria-selected={mode === entry}
                onClick={() => switchMode(entry)}
                className="vp-pressable"
                style={{
                  minHeight: 44,
                  padding: "0 14px",
                  borderRadius: 999,
                  border: `1px solid ${mode === entry ? "var(--vp-color-accent, #e8b34b)" : "var(--vp-color-border, #2b2e38)"}`,
                  background:
                    mode === entry
                      ? "var(--vp-color-accent-soft, rgba(232,179,75,.14))"
                      : "var(--vp-color-surface-raised, #1f2129)",
                  color:
                    mode === entry
                      ? "var(--vp-color-accent, #e8b34b)"
                      : "var(--vp-color-text, #eceef4)",
                  font: "inherit",
                  fontWeight: 600,
                  cursor: "pointer",
                }}
              >
                {MODE_LABELS[entry]}
              </button>
            ))}
          </div>
          <form
            className="vp-wordlab__search"
            onSubmit={(event) => {
              event.preventDefault();
              if (mode === "rhyme") void runSearch(query);
              else {
                setSubmittedQuery(query.trim().toLowerCase());
                if (mode !== "saved") ensureLexicon();
              }
            }}
          >
            <label className="vp-field">
              <span className="vp-field__label">
                {mode === "rhyme"
                  ? "Rhyme with"
                  : mode === "pattern"
                    ? "Pattern (* any run, ? one letter, _ one word)"
                    : mode === "saved"
                      ? "Search saved words"
                      : `${MODE_LABELS[mode]} for`}
              </span>
              <input
                ref={queryInputRef}
                className="vp-input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={mode === "pattern" ? "e.g. br*ken or _ of _" : "e.g. night"}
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
          {suggestedWord && query.trim().toLowerCase() !== suggestedWord.toLowerCase() && (
            <button
              type="button"
              className="vp-wordlab__suggested"
              onClick={() => {
                setQuery(suggestedWord);
                setSubmittedQuery(suggestedWord.trim().toLowerCase());
                if (mode === "rhyme") void runSearch(suggestedWord);
              }}
            >
              Use “{suggestedWord}” from your last line
            </button>
          )}

          {mode === "rhyme" && (
          <>
          <div className="vp-wordlab__controls">
            <label className="vp-field vp-field--slider">
              <span className="vp-field__label">
                Strictness — {strictnessLabel(strictness)} (
                {Math.round(strictness * 100)}%)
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
                aria-label="Rhyme strictness"
              />
            </label>
            <div className="vp-wordlab__filters">
              {(
                [
                  ["Min syllables", minSyllables, setMinSyllables],
                  ["Max syllables", maxSyllables, setMaxSyllables],
                  ["Min letters", minLength, setMinLength],
                  ["Max letters", maxLength, setMaxLength],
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
          </div>

          {dictionaryLoaded === false && searchState === "done" && (
            <div className="vp-banner vp-banner--info" role="status">
              <span className="vp-banner__icon">
                <AlertIcon />
              </span>
              <span className="vp-banner__text">
                The pronunciation dictionary isn’t loaded in this build, so
                rhyme search can’t run yet. Syllable counts are estimates
                until it is.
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
              <p className="vp-wordlab__status">Searching the dictionary…</p>
            )}
            {searchState === "idle" && (
              <p className="vp-wordlab__status">
                Type a word — or end a line and open Word Lab to search its
                last word.
              </p>
            )}
            {searchState === "done" && results.length === 0 && dictionaryLoaded !== false && (
              <p className="vp-wordlab__status">
                No rhymes found for “{searchedWord}” at this strictness. If
                it’s a name or slang beyond the built-in set, teach it
                below with a pronunciation override.
              </p>
            )}
            {searchState === "done" && results.length > 0 && (
              <>
                <p className="vp-wordlab__status">
                  {results.length} {pluralize(results.length, "rhyme")} for “
                  {searchedWord}” — tap a word to{" "}
                  {onInsertWord ? "insert it at the cursor" : "copy it"}, star
                  to save it.
                </p>
                <ul className="vp-wordlab__results">
                  {results.map((result, resultIndex) => {
                    const isSaved = savedSet.has(result.word.toLowerCase());
                    return (
                      <li key={result.word} className="vp-wordlab__result vp-anim-card-in"
                          style={{ "--vp-i": resultIndex } as CSSProperties}>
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
                          <span className="vp-wordlab__word">{result.word}</span>
                          <span className="vp-wordlab__meta">
                            {result.syllables}{" "}
                            {pluralize(result.syllables, "syllable")}
                            {result.stress ? ` · stress ${result.stress}` : ""}
                          </span>
                          <span
                            className={`vp-kind-badge vp-kind-badge--${result.kind}`}
                          >
                            {result.kind}
                          </span>
                          {copiedWord === result.word ? (
                            <span className="vp-wordlab__copied">
                              <CheckIcon size={15} /> Copied
                            </span>
                          ) : (
                            <span className="vp-wordlab__copy-hint">
                              <CopyIcon size={15} />
                            </span>
                          )}
                        </button>
                        <button
                          type="button"
                          className={
                            "vp-icon-btn vp-wordlab__star" +
                            (isSaved ? " vp-wordlab__star--saved" : "")
                          }
                          onClick={() => void toggleSaved(result.word)}
                          aria-pressed={isSaved}
                          aria-label={
                            isSaved
                              ? `Remove ${result.word} from saved words`
                              : `Save ${result.word}`
                          }
                        >
                          <StarIcon size={20} filled={isSaved} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </div>

          </>
          )}

          {mode !== "rhyme" && (
            <div aria-live="polite">
              {(isThesaurusMode(mode) || mode === "alliteration" || mode === "pattern") &&
                lexiconState === "loading" && (
                  <p className="vp-wordlab__status">
                    Loading the thesaurus (WordNet, bundled with the app)…
                  </p>
                )}
              {(isThesaurusMode(mode) || mode === "alliteration" || mode === "pattern") &&
                lexiconState === "failed" && (
                  <div className="vp-banner" role="alert">
                    <span className="vp-banner__icon">
                      <AlertIcon />
                    </span>
                    <span className="vp-banner__text">
                      The thesaurus couldn’t be loaded, so{" "}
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
                  Thesaurus ready — {lexiconEntryCount.toLocaleString()} words
                  (Princeton WordNet 3.1).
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
                    “{submittedQuery.trim()}” isn’t in the thesaurus — no
                    results are invented for unknown words.
                  </p>
                )}
              {submittedQuery.trim() &&
                thesaurusKnown !== false &&
                modeResults.length === 0 &&
                lexiconState !== "loading" &&
                !(isThesaurusMode(mode) && lexiconState === "failed") && (
                  <p className="vp-wordlab__status">
                    No {MODE_LABELS[mode].toLowerCase()} found for “
                    {submittedQuery.trim()}”.
                  </p>
                )}
              {modeResults.length > 0 && (
                <>
                  <p className="vp-wordlab__status">
                    {modeResults.length}{" "}
                    {pluralize(modeResults.length, "word")} — tap a word to{" "}
                    {onInsertWord ? "insert it at the cursor" : "copy it"},
                    star to save it.
                  </p>
                  <ul className="vp-wordlab__results">
                    {modeResults.map((result, resultIndex) => {
                      const isSaved = savedSet.has(result.word.toLowerCase());
                      return (
                        <li key={result.word} className="vp-wordlab__result vp-anim-card-in"
                          style={{ "--vp-i": resultIndex } as CSSProperties}>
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
                            <span className="vp-wordlab__word">{result.word}</span>
                            {result.meta && (
                              <span className="vp-wordlab__meta">{result.meta}</span>
                            )}
                            {copiedWord === result.word ? (
                              <span className="vp-wordlab__copied">
                                <CheckIcon size={15} /> Copied
                              </span>
                            ) : (
                              <span className="vp-wordlab__copy-hint">
                                <CopyIcon size={15} />
                              </span>
                            )}
                          </button>
                          <button
                            type="button"
                            className={
                              "vp-icon-btn vp-wordlab__star" +
                              (isSaved ? " vp-wordlab__star--saved" : "")
                            }
                            onClick={() => void toggleSaved(result.word)}
                            aria-pressed={isSaved}
                            aria-label={
                              isSaved
                                ? `Remove ${result.word} from saved words`
                                : `Save ${result.word}`
                            }
                          >
                            <StarIcon size={20} filled={isSaved} />
                          </button>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )}
            </div>
          )}

          <section className="vp-wordlab__section vp-anim-panel-in" aria-label="Saved words">
            <h3 className="vp-wordlab__heading">Saved words</h3>
            {savedError && (
              <p className="vp-wordlab__error" role="alert">
                {savedError}
              </p>
            )}
            {savedLoading ? (
              <p className="vp-wordlab__status">Loading saved words…</p>
            ) : savedWords.length === 0 ? (
              <p className="vp-wordlab__status">
                Nothing saved yet — star a rhyme to keep it here.
              </p>
            ) : (
              <ul className="vp-wordlab__saved">
                {savedWords.map((word, wordIndex) => (
                  <li key={word} className="vp-wordlab__saved-chip vp-anim-pop-in"
                  style={{ "--vp-i": wordIndex } as CSSProperties}>
                    <button
                      type="button"
                      className="vp-wordlab__saved-word"
                      onClick={() => {
                        setQuery(word);
                        setSubmittedQuery(word);
                        if (mode === "rhyme") void runSearch(word);
                      }}
                      aria-label={`Find rhymes for ${word}`}
                    >
                      {word}
                    </button>
                    <button
                      type="button"
                      className="vp-wordlab__saved-remove"
                      onClick={() => void toggleSaved(word)}
                      aria-label={`Remove ${word} from saved words`}
                    >
                      <CloseIcon size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section
            className="vp-wordlab__section vp-anim-panel-in"
            aria-label="Pronunciation override"
          >
            <h3 className="vp-wordlab__heading">Teach a pronunciation</h3>
            <p className="vp-wordlab__status">
              For names and slang the dictionary misses. Common slang
              (finna, bruh, flexin…) is built in; teach anything else
              here. ARPABET phonemes with stress digits on vowels, e.g.{" "}
              <code>K AE1 T</code> for “cat”. Your pronunciation always
              wins over the built-in one.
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
                <span className="vp-field__label">Phonemes</span>
                <input
                  className="vp-input vp-input--mono"
                  value={overridePhonemes}
                  onChange={(event) => setOverridePhonemes(event.target.value)}
                  placeholder="K OW1 D AH0"
                  autoComplete="off"
                  autoCapitalize="characters"
                />
              </label>
            </div>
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
                Built-in slang pronunciation: <code>{seedEntry.phonemes}</code>{" "}
                — {seedEntry.gloss}. Edit and save to make it yours.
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
                  Delete override
                </button>
              )}
            </div>
          </section>
        </div>
      </section>
    </div>
  );
}
