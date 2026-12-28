/*
 * Word Lab bottom sheet (lane 3, M1): rhyme search over the native
 * dictionary engine, saved words, and pronunciation overrides.
 *
 * Honesty rules baked into the UI:
 * - Tap a result copies it (the editor handle has no insert-at-cursor
 *   yet) and the sheet says so.
 * - When the dictionary isn't loaded, results/empty states say the
 *   native engine is required instead of guessing.
 * - Unknown query words return no results; the override editor is
 *   offered as the fix.
 */

import { useCallback, useEffect, useRef, useState } from "react";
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
import { AlertIcon, CheckIcon, CloseIcon, CopyIcon, StarIcon } from "../icons";

interface WordLabProps {
  open: boolean;
  /** Selected word, else last line's end word, else "". */
  suggestedWord: string;
  strictness: number;
  onStrictnessChange: (value: number) => void;
  overrides: PronunciationOverrides;
  onOverridesChange: (overrides: PronunciationOverrides) => void;
  onClose: () => void;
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
}: WordLabProps) {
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
          overrides,
        });
        if (seq !== searchSeqRef.current) return;
        setResults(outcome.results);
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

  // On open: seed from the suggested word, load saved words, search.
  useEffect(() => {
    if (open && !wasOpenRef.current) {
      const seed = suggestedWord.trim().toLowerCase();
      setQuery(seed);
      setOverrideWord(seed);
      setOverridePhonemes(seed ? (overrides[seed] ?? "") : "");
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

  // Escape closes the sheet.
  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, open]);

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
      setOverridePhonemes("");
      setOverrideNotice(`Pronunciation override removed for “${word}”.`);
    } catch (error) {
      setOverrideError(errorMessage(error));
    } finally {
      setOverrideBusy(false);
    }
  };

  const existingOverride = overrides[overrideWord.trim().toLowerCase()];

  return (
    <div className="vp-sheet-backdrop" onClick={onClose}>
      <section
        className="vp-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Word Lab"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="vp-sheet__grab" aria-hidden={true} />
        <header className="vp-sheet__header">
          <h2 className="vp-sheet__title">Word Lab</h2>
          <span className="vp-sheet__subtitle">Rhymes for your line endings</span>
          <button
            type="button"
            className="vp-icon-btn"
            onClick={onClose}
            aria-label="Close Word Lab"
          >
            <CloseIcon />
          </button>
        </header>

        <div className="vp-sheet__scroll">
          <form
            className="vp-wordlab__search"
            onSubmit={(event) => {
              event.preventDefault();
              void runSearch(query);
            }}
          >
            <label className="vp-field">
              <span className="vp-field__label">Rhyme with</span>
              <input
                ref={queryInputRef}
                className="vp-input"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="e.g. night"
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
                void runSearch(suggestedWord);
              }}
            >
              Use “{suggestedWord}” from your last line
            </button>
          )}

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
                it’s a name or slang the dictionary doesn’t know, teach it
                below with a pronunciation override.
              </p>
            )}
            {searchState === "done" && results.length > 0 && (
              <>
                <p className="vp-wordlab__status">
                  {results.length} {pluralize(results.length, "rhyme")} for “
                  {searchedWord}” — tap a word to copy it, star to save it.
                  Insert-at-cursor isn’t available yet.
                </p>
                <ul className="vp-wordlab__results">
                  {results.map((result) => {
                    const isSaved = savedSet.has(result.word.toLowerCase());
                    return (
                      <li key={result.word} className="vp-wordlab__result">
                        <button
                          type="button"
                          className="vp-wordlab__result-main"
                          onClick={() => void handleCopy(result.word)}
                          aria-label={`Copy ${result.word}`}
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

          <section className="vp-wordlab__section" aria-label="Saved words">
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
                {savedWords.map((word) => (
                  <li key={word} className="vp-wordlab__saved-chip">
                    <button
                      type="button"
                      className="vp-wordlab__saved-word"
                      onClick={() => {
                        setQuery(word);
                        void runSearch(word);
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
            className="vp-wordlab__section"
            aria-label="Pronunciation override"
          >
            <h3 className="vp-wordlab__heading">Teach a pronunciation</h3>
            <p className="vp-wordlab__status">
              For names and slang the dictionary misses. ARPABET phonemes
              with stress digits on vowels, e.g.{" "}
              <code>K AE1 T</code> for “cat”.
            </p>
            <div className="vp-wordlab__override-fields">
              <label className="vp-field">
                <span className="vp-field__label">Word</span>
                <input
                  className="vp-input"
                  value={overrideWord}
                  onChange={(event) => {
                    setOverrideWord(event.target.value);
                    const existing =
                      overrides[event.target.value.trim().toLowerCase()];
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
                Current override: <code>{existingOverride}</code>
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
