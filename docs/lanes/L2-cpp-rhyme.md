# L2 — C++ rhyme engine (M1, 2026-12-28)

Scope: `native/cpp/**` except `tests/`. Files changed:
`analysis.h`, `analysis.cpp`, `jni_bridge.cpp`. `CMakeLists.txt`
unchanged (no new translation units). Original C++17, no external
dependencies, no locale dependence (explicit ASCII classification,
manual number parsing/formatting), deterministic output.

## What was built

M0 v1 API (`analyzeText`, `toJson`, `analyzeTextJson`,
`countSyllablesInWord`, `countCodePoints`) is byte-for-byte
behavior-identical; the v2 engine is additive and reuses M0 line
splitting, word scanning, and the syllable heuristic as fallback,
so line/word/char counts can never diverge between versions.

New C++ API (namespace `versopad`, declared in `analysis.h`):

- `DictionaryStats setDictionary(const std::string& tsvBytes)` —
  parse/replace the global dictionary; `dictionaryLoaded()`,
  `dictionaryStats()`, `clearDictionary()`.
- `bool parsePronunciation(text, Pronunciation&)` /
  `isValidPronunciation(text)` — ARPABET validation (override rule).
- `std::vector<Pronunciation> pronunciationsFor(word, overrides)` —
  override wins, else dictionary alternates in file order.
- `TextAnalysisV2 analyzeTextV2(text, AnalyzeOptions{strictness,
  overrides})`, `toJsonV2`, `analyzeTextJsonV2`.
- `RhymeSearchResult rhymeSearch(word, RhymeSearchOptions{...})`,
  `rhymeSearchJson`.
- `RhymeKind rhymeKindBetween(a, b)` (ungated), `rhymeKindName`,
  `rhymeKindScore`, `rhymeKindAllowed(kind, strictness)`,
  `normalizeWord`.

## JNI surface (for lane 5 Kotlin)

```kotlin
object NativeCore {
    init { System.loadLibrary("versopad_core") }
    external fun analyzeText(requestJson: String): String
    external fun rhymeSearch(requestJson: String): String
    external fun nativeSetDictionary(bytes: ByteArray): Boolean
    external fun validatePronunciation(phonemes: String): Boolean
}
```

- `analyzeText` request: `{"schemaVersion":2,"text":"...",
  "strictness":0.7,"overrides":{"word":"K AE1 T"}}` → v2 analysis
  JSON. schemaVersion 1 or 2 or absent accepted (response is
  always v2); strictness/overrides optional; unknown fields
  skipped; non-object input treated as raw text (M0 tolerance).
- `rhymeSearch` request: `{"word":"cat","strictness":0.7,
  "limit":50,"minSyllables":1,"maxSyllables":3,"minLength":2,
  "maxLength":9,"overrides":{...}}` →
  `{"results":[{word,syllables,stress,score,kind}...],
  "dictionaryLoaded":bool}`. Non-object input = raw query word.
- `nativeSetDictionary` takes raw `cmudict.tsv` asset bytes,
  returns true iff ≥1 valid entry loaded. Call it lazily once;
  parse of a synthetic 130k-entry dictionary measured 141 ms on
  the host at -O2, so load off the main thread. Safe to call
  again (atomic swap; in-flight analyses finish on the old copy).
- `validatePronunciation` is the setOverride validation rule.
- Errors: malformed JSON / wrong field types / unsupported
  schemaVersion / null args throw `IllegalArgumentException`.
  Invalid ARPABET inside `overrides` never throws — those entries
  are ignored so stored overrides cannot brick analysis.
- Numeric fields: strictness any JSON number (core clamps to
  [0,1]); limit/filters truncate toward zero, clamp to ±1e9.

## Semantics decisions (Python reference must match)

All of these were independently confirmed by lane 7's v2 golden
vectors (55 cases) passing against this implementation.

- Word normalization for lookup/endWord: ASCII-lowercase, strip
  leading/trailing apostrophes, keep internal ones (`don't` stays
  `don't`, `'cause` → `cause`, `dogs'` → `dogs`).
- Syllables/stress from first pronunciation (override wins);
  alternate pronunciations used for rhyme matching only. Unknown
  word: M0 heuristic syllables, stress `0` per syllable, line
  `estimated:true`. Empty/wordless line: `estimated:false`,
  `stress:""`, `endWord:""`.
- Line `stress` concatenates every word's stress digits in order.
- Rhyme tail: from last primary-stressed vowel, else last vowel,
  to end. Stress digits ignored in all comparisons except tail
  start choice. Perfect = tails identical (base phonemes);
  multisyllabic = perfect with >1 vowel in tail; slant =
  tail-start vowel equal and (final consonants equal or both end
  in a vowel) with tails differing; assonance = tail-start vowel
  equal only. Best kind across alternate-pronunciation pairs;
  rank multisyllabic > perfect > slant > assonance.
- Strictness clamped to [0,1] (NaN → 0.7). Gates: slant allowed
  iff strictness < 0.85; assonance iff < 0.5; perfect/multi
  always. (So 0.85 excludes slant, 0.5 includes slant, excludes
  assonance.)
- Groups: union-find over lines whose end word has a
  pronunciation, pairwise gated best kind, transitive. Only
  groups of ≥2 lines get ids, assigned by first occurrence;
  singletons and unknown/empty end words get `rhymeGroup:-1`,
  `rhymeKind:"none"`. A line's kind is its best gated edge to any
  other line in its group. Identical known end words group as
  perfect/multisyllabic.
- rhymeSearch: query normalized; override or dictionary
  pronunciations (alternates match); unknown query → `results:[]`
  (dictionaryLoaded still reported honestly). Candidates =
  dictionary words (override pronunciation replaces dictionary
  one) plus override-only words; query word excluded. Filters
  apply to candidate first-pronunciation syllables and normalized
  word length. Sort score desc (perfect/multi 1, slant 0.75,
  assonance 0.55), syllable closeness to query first
  pronunciation, alphabetical — a total order, independent of
  dictionary file order. `limit <= 0` → empty. Score emitted as
  literal `1` / `0.75` / `0.55`.
- Overrides: keys normalized; invalid ARPABET entries ignored;
  if two keys normalize to the same word, the later key in sorted
  order wins (std::map iteration). An override is a single
  pronunciation (no alternates).
- Pronunciation validity: whitespace-separated ARPABET tokens,
  case-insensitive; 15 vowels may carry stress digit 0/1/2
  (absent = 0), 24 consonants must not carry a digit; at least
  one vowel required; ≤64 phonemes.

## Dictionary parser robustness

Never crashes on bad data. Tolerates UTF-8 BOM, CRLF, blank lines,
`#` comment lines, spaces around the word field, uppercase words
and phonemes. Skips and counts (`skippedLines`): no tab, invalid
word (after normalization must be `[a-z0-9'-]` with ≥1 letter,
≤128 chars), invalid phoneme/no vowel, line >4096 bytes, and
pronunciations beyond 16 per word. Duplicate pronunciations for a
word are stored once (not counted as skipped). If zero valid
entries remain, the dictionary unloads (`dictionaryLoaded:false`)
and analysis falls back to the labeled heuristic. Storage is an
immutable hash map swapped under a mutex; readers hold a
`shared_ptr` snapshot, so searches never block on a reload.

## Verification (host, throwaway checks in /tmp, not in repo)

- `g++ -std=c++17 -Wall -Wextra` clean for `analysis.cpp` and
  `jni_bridge.cpp` (JDK 21 headers).
- Fixture-dictionary check (~90 assertions): M0 JSON unchanged,
  dict load/skip counts, dedupe, alternates, validation, kind
  classification incl. love/above perfect and cat/act slant,
  gates at 0.85/0.5, grouping/transitivity/singletons, estimated
  flags, override win/ignore-invalid, search sort/filters/limit/
  unknown-query/override candidates, no-dictionary honesty.
  ALL PASSED.
- Real JVM harness loading `libversopad_core.so`: all four JNI
  entry points, JSON in/out, raw-text/raw-word tolerance,
  schemaVersion 1 request, bad-dictionary unload, and
  `IllegalArgumentException` on malformed requests. ALL PASSED.
- Fuzz: 200 iterations of random bytes (with tab/newline/phoneme
  fragments) through setDictionary/analyze/rhymeSearch — no crash.
- Perf (host, -O2): synthetic 130,001-word dictionary parse
  141 ms; rhymeSearch full scan 19 ms; 200-line analyze <1 ms.
- Lane 7's `native/cpp/tests/host_test.cpp` compiled against this
  core and run from repo root: **94 passed, 0 failed** (39 v1 M0
  golden cases + 55 v2 cases).

Not verified here: on-device/NDK build (coordinator integration),
real `cmudict.tsv` asset (lane 1) — parser was checked against a
fixture and synthetic data only.
