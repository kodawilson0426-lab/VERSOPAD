# Lane 7 (M1) — Python reference v2 + tests

Scope owned: `reference/**` except `reference/cmudict_compile.py`,
`tests/**` except `tests/export.test.ts`, `native/cpp/tests/**`, this file.
No git commit made.

## What landed

- `reference/fixture_dictionary.tsv` — small hand-built dictionary (57
  words) for tests: cat/hat/bat/flat (+ cab/can/cap/tag assonance,
  cast/last slant), love/above/glove (+ dove with alternate
  pronunciation, can with alternate), time/rhyme/climb, shining/mining/
  grinding, fire/higher/desire, unbelievable/conceivable/retrievable,
  orange/storage, beat/heat/street/least/deep/see, don't, function
  words. Unknown slang (`yeet`, `rizz`) deliberately absent.
- `reference/analysis_reference.py` — v1 code unchanged (M0 vectors
  regenerate byte-identical); v2 added below it:
  `parse_dictionary` / `load_dictionary`, `parse_pronunciation`,
  `normalize_word`, `rhyme_kind_between`, `analyze_text_v2`,
  `rhyme_search`, golden-v2 generation. CLI: `--v2`, `--rhyme WORD`,
  `--vectors-v2`, with `--dict/--no-dict/--strictness/--limit/
  --override word="K AE1 T"`.
- `reference/golden_vectors_v2.json` — 55 cases
  (`{schemaVersion, dictionary, description, cases:[{name, kind,
  input, expected}]}`; `input.dictionary:false` = run with no
  dictionary). Coverage: perfect/multisyllabic/slant/assonance
  grouping, group-id order, mixed-kind group, strictness gates incl.
  0.85/0.5 boundaries, overrides (unknown word rhymes, slant→
  multisyllabic, breaks rhyme, invalid ignored, applies to search
  candidate), unknown-word estimated fallback, unknown repeated never
  groups, no-dictionary fallback, alternate pronunciations,
  endWord normalization, stress concatenation; rhymeSearch sort
  (score → syllable closeness → alphabetical), filters
  (min/max syllables, min/max length), limit/limit-0, exclude-self,
  unknown query, unknown query + override, no-dictionary search,
  query normalization.
- `reference/test_analysis_reference.py` — 20 unittest cases:
  hand-computed semantics (so regenerating vectors can't bless a
  regression) + checked-in vectors match the reference exactly.
- `native/cpp/tests/host_test.cpp` — now runs both suites:
  `host_test [v1Vectors] [v2Vectors] [dictionaryTsv]`; defaults derive
  v2 + fixture paths from the v1 path's directory, so the old M0
  one-argument invocation runs everything. V2 cases call
  `setDictionary`/`clearDictionary` (per-case `dictionary:false`),
  `analyzeTextJsonV2`, `rhymeSearchJson`. Field-by-field JSON compare
  as before (numeric tolerance covers score `1` vs `1.0`).
- `tests/bridge.test.ts` — M0 golden vectors lifted to the v2
  browser-fallback shape (counts/syllables unchanged;
  `dictionaryLoaded:false`, stress 0s, estimated, no groups).
- `tests/text.test.ts` — 3 structure assertions updated to the v2
  section shape; all round-trip/migration-text assertions unchanged.
- `tests/bridge-v2.test.ts` (new, 22 tests) — fallback v2 shape,
  options-object call form, override-driven syllables/stress in the
  fallback, stored-override opt-out via explicit `{}`, rhymeSearch
  honest-empty + validation, overrides/saved-words CRUD +
  normalization + persistence + corrupt-storage, share/pick node
  fallback, word/phoneme validators.
- `tests/sections.test.ts` (new, 21 tests) — `getSections` indexing
  vs actual bodyText, all 8 kinds, M0 migration (getSections wrap,
  bodyText unchanged, `docFromJson` valid v2 node, round-trip),
  never-throws on bad input, deterministic id repair. Imports
  `getSections` from `src/editor/text` and `docFromJson` from
  `src/editor/schema` (no DOM/editor component import).

## Contract ambiguities resolved (Python + C++ agree; vectors pin them)

1. **Line stress** = one digit per syllable for the whole line, words
   concatenated, no separator; unknown words contribute `0` per
   heuristic syllable; blank line `""`.
2. **Word normalization** (lookup + endWord): ASCII-lowercase, strip
   outer apostrophes, keep internal (`don't`). Exact lookup only —
   no stemming/possessive handling.
3. **Alternate pronunciations**: syllables/stress from the first;
   rhyme matching takes the best kind across alternates. A valid
   override replaces all alternates.
4. **Tail comparison ignores stress digits** except for choosing the
   tail start (last primary-stressed vowel, else last vowel).
   `K AE2 T` vs `B AE0 T` is perfect.
5. **Grouping** = connected components (transitive union) over
   strictness-allowed pairwise kinds; only groups of ≥2 get ids,
   assigned by first occurrence; a line's `rhymeKind` is its best
   allowed kind to any group mate (rank multisyllabic > perfect >
   slant > assonance). Identical known end words group (perfect);
   unknown end words never group, even repeated; blank lines never
   group.
6. **Strictness** clamped to [0,1], NaN → 0.7 (engine level; the TS
   bridge rejects out-of-range/NaN before calling). Gates: ≥0.85
   perfect/multisyllabic only, ≥0.5 adds slant, <0.5 adds assonance.
7. **Pronunciation validity**: ARPABET tokens, vowels may omit the
   stress digit (=0), consonants must not carry one, ≥1 vowel, ≤64
   phonemes. Invalid overrides are ignored by the engine (the bridge
   rejects them earlier with `INVALID_ARGUMENT`).
8. **dictionaryLoaded** reflects the dictionary only: overrides still
   pronounce (and, in the engine, rhyme) with no dictionary. The TS
   fallback uses overrides for syllables/stress/estimated but never
   forms rhyme groups and `rhymeSearch` always returns
   `{results:[], dictionaryLoaded:false}` per contract.
9. **rhymeSearch**: candidates = dictionary ∪ override words minus
   the query; filters inclusive; length = normalized word chars;
   `limit<=0` → no results at engine level (bridge validates
   `limit>=1`); sort score desc → syllable closeness to the query's
   first pronunciation → alphabetical. Engine does **not** trim query
   whitespace (bridge `validateWord` trims/lowercases first).
10. **Dictionary parsing**: blank/`#` lines ignored, BOM + CRLF
    tolerated, malformed lines skipped, duplicate pronunciations
    stored once, ≤16 alternates per word; no valid entries =
    dictionary not loaded.
11. **time/rhyme/climb is perfect, not slant**, under the contract
    semantics (identical tails `AY M`). The task brief called it
    slant; slant is demonstrated with cat/cast, shining/grinding,
    and orange/storage instead. Likewise the orange override case
    lands on multisyllabic (tail spans two vowels), named as such.

## Verification (2026-12-28, this lane)

- `python3 reference/analysis_reference.py --vectors /tmp/gv1.json`
  → byte-identical to checked-in M0 `golden_vectors.json`.
- `cd reference && python3 -m unittest test_analysis_reference`
  → **20 tests OK**.
- `g++ -std=c++17 -Wall -Wextra -I native/cpp native/cpp/analysis.cpp
  native/cpp/tests/host_test.cpp -o /tmp/host_test &&
  /tmp/host_test reference/golden_vectors.json`
  → **v1: 39/39, v2: 55/55, 94 passed, 0 failed** (Python reference
  and C++ core agree on every case; one initial mismatch — query
  whitespace trimming — was resolved in favor of the C++
  `normalizeWord` definition, see ambiguity 9).
- `npx vitest run` (full suite incl. lane 6 export tests)
  → **5 files, 195 tests passed** (bridge 87, bridge-v2 22,
  sections 21, text 42, export 23). M0 baseline was 129; no M0
  assertion was weakened — only the v2 shape lifts noted above.
- `npx tsc --noEmit` → clean.

## Observations for the coordinator (not changed — other lanes' files)

- `src/native/bridge.ts` `EMPTY_BODY_JSON` is still the M0 shape
  (`{"type":"doc","content":[{"type":"paragraph"}]}`) while the
  editor's `emptyDocJson()` is v2 sections. New documents therefore
  start as M0 bodyJson and migrate on open (works, and
  `bridge.test.ts` pins the current shape). Worth aligning so stored
  docs are v2 from creation, or explicitly accepting migration-on-open.
- Bridge `rhymeSearch` rejects `limit: 0` while the engine treats
  `limit<=0` as "no results" (golden case `search-limit-zero` pins
  the engine behavior for Kotlin/JNI callers). Harmless layering, but
  the two behaviors differ if the UI ever passes 0.
