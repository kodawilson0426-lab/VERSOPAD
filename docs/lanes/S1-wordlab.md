# S1 WordLab/flow (M2) — stream report, 2026-12-28 phase 1

## Files (all inside S1 ownership; no shared screens/bridge/editor touched)
- `src/wordlab/modes.ts` — original pure logic: `normalizeWord`,
  `cleanWordList`, `wordOnset`, `findAlliterations` (full-onset score 1,
  first-letter 0.6, optional phonetic `onsetOverrides`), `groupByOnset`,
  `patternToRegExp`/`searchByPattern` (`*` any run, `?` one char, `_`
  one-word phrase slot, no-wildcard = substring; spaces around `*` are
  literal), `searchSavedWords` (prefix > substring, empty = browse),
  `harvestVocabulary` (frequency word bank from any document text).
- `src/wordlab/lexicon.ts` — synonym/antonym/related over a
  caller-supplied lexicon: `parseLexiconTsv`, `buildLexiconIndex`,
  `lookupRelation(index, word, relation, {pos?, limit?})`,
  `lexiconHas`, `lexiconPos`. Unknown word → `[]` (honest, no guessing).
- `src/wordlab/flow.ts` — `buildFlowModel(analysis, {beatsPerBar=4,
  syllablesPerBeat=2})` → per-line stress cells (level/beat/onBeat),
  rhyme color index (group % 8, matches `--vp-rhyme-0..7`), scheme
  letters (first-occurrence A/B/C…, `A1` after Z), bar start/offset/
  spanned/endsOnBarline/overflow; summary (totalBars, avgSyllablesPerLine,
  rhymeScheme over non-blank lines with `-` unrhymed, rhymedLineRatio,
  estimatedLines, dictionaryLoaded). `stressPatternLabel`:
  iambic/trochaic/even/mixed, `estimated` when the line is estimated.
  Blank lines don't advance bars. Estimated-line `0` stress renders as
  level `unknown`, never claimed unstressed.
- `src/wordlab/index.ts` — barrel export. `src/wordlab/flow.css` —
  original styles on design tokens (light/dark via tokens, reduced
  motion respected, 44px touch rows when tappable).
- `src/components/FlowView.tsx` — presentation only.
- `tests/wordlab.test.ts` — 21 tests, all passing (see below).

## WordNet: NOT adopted this phase (deliberate)
No `reference/wordnet_compile.py`, no `wordnet.tsv` asset, no license
evidence claimed. Reasons: (1) license not verified from source within
the phase-1 window — per instructions, unclear ⇒ skip; (2) there is no
asset-loading path inside S1 ownership (bridge/native are S8/coordinator),
so an asset would be dead weight at the 16:00 checkpoint. Instead the
lexicon interchange format is defined and tested so a verified dataset
drops in without API change:
`word<TAB>pos<TAB>syn,syn<TAB>ant,ant<TAB>rel,rel` (UTF-8, `#` comments,
phrases with spaces allowed). Next step for a later phase: verify
Princeton WordNet / Open English WordNet license from source, record in
LICENSES.md, compile to this TSV, load via bridge (S8), feed
`buildLexiconIndex(parseLexiconTsv(text))`. Until then synonym/antonym/
related modes return `[]` for words not in a supplied lexicon — UI must
say so rather than imply a thesaurus exists. Alliteration, pattern, and
saved-word modes work today over dictionary words passed in, saved words
(bridge `listSavedWords`), or `harvestVocabulary(bodyText)`.

## Integration notes for coordinator
- FlowView props: `{analysis: TextAnalysis|null, beatsPerBar?,
  syllablesPerBeat?, title?, onLineTap?(lineIndex), hideSummary?}`.
  Feed it the same analysis the stats bar uses; derive `beatsPerBar`
  from `metadata.timeSignature` numerator when present. `onLineTap` is
  optional — omit for read-only (rows render as divs, not buttons).
  Empty/null analysis renders an honest empty/analyzing state.
- Word Lab sheet (existing `src/components/WordLab.tsx`, not edited):
  add mode tabs using `WORD_LAB_MODES`; alliteration/pattern/saved need
  a word list — saved words via bridge, or harvested vocabulary from the
  open document (works for every doc type, no native dependency).
  Synonym/antonym/related need a lexicon index (see WordNet note).
- Universal: nothing here is song-specific; prose/screenplay/journal
  get rhythm/density + vocabulary modes from the same functions.
- Known limits: alliteration onset is orthographic unless the caller
  passes phonetic `onsetOverrides` (e.g. from CMUdict first phonemes —
  a bridge/native feed would make "knight/night" exact). Bar model
  accumulates across blank lines/sections; build one model per section
  slice if per-section bar reset is wanted.

## Tests
`npx vitest run tests/wordlab.test.ts` → 21/21 passed.
`npx tsc --noEmit` → no errors in S1 files (one pre-existing in-flight
error in `src/audio/takes.ts`, stream S2, not touched).
No git commit (coordinator checkpoints).

---

# S1 phase 2 — WordNet thesaurus (2026-12-28, supersedes "NOT adopted" above)

## License evidence (verified from the source itself)
- Source: Princeton WordNet **3.1** dict-only archive
  `https://wordnetcode.princeton.edu/wn3.1.dict.tar.gz`
  (Princeton's canonical WordNet code server), SHA-256
  `3f7d8be8ef6ecc7167d39b10d66954ec734280b5bdcd57f7d9eafe429d11c22a`,
  pinned in the compiler; compile refuses on mismatch.
- The license text is embedded as the header of every data file
  (`dict/data.noun` etc.) in that archive — verified there, not from a
  secondary summary: *"Permission to use, copy, modify and distribute
  this software and database and its documentation for any purpose and
  without fee or royalty is hereby granted, provided that you agree to
  comply with the following copyright notice and statements, including
  the disclaimer, and that the same appear on ALL copies of the
  software, database and documentation, including modifications…"*
  *"WordNet 3.1 Copyright 2011 by Princeton University. All rights
  reserved."* Princeton's name may not be used in advertising/publicity
  for distribution (we don't). Compiler re-verifies these phrases in
  all four data files on every run and refuses otherwise.
- Notice compliance: full notice+disclaimer reproduced verbatim in
  `public/wordnet-LICENSE.txt` AND as `#` header comments in
  `public/wordnet.tsv` itself (the modified copy). Coordinator/S8:
  please also add a WordNet entry to LICENSES.md pointing at
  `public/wordnet-LICENSE.txt` (S8-owned file, not edited here).

## Files (S1 ownership only; no shared screens/bridge touched, no commit)
- `reference/wordnet_compile.py` — original compiler: download/cache
  (cache in /tmp, archive never in git), SHA pin + license-header
  verification, parse `data.{noun,verb,adj,adv}` (117,791 synsets),
  emit phase-1 TSV + license file; `--offline`, `--archive`, `--check`.
- `public/wordnet.tsv` — **10,569,032 bytes, 152,921 entries,
  145,141 unique words** (noun 115,843 / verb 11,534 / adjective
  21,414 / adverb 4,130), format `word<TAB>pos<TAB>syn<TAB>ant<TAB>rel`.
  Synonyms = co-lemmas of the word's synsets; antonyms = `!` pointers
  (word-number specific, symmetrized); related = `&` similar, `^`
  also-see, `+` derivationally related, `\` pertainym, `=` attribute,
  `@` hypernym (`&`/`^` symmetrized so head adjectives list their
  satellites). Hyponyms/meronyms/domains excluded (flood, not
  thesaurus relations). Relation-less entries omitted.
- `public/wordnet-LICENSE.txt` — source/version/SHA + verbatim notice.
- `src/wordlab/wordnet.ts` — `loadWordNetLexicon()`: lazy
  `fetch('/wordnet.tsv')`, single cached promise/index, honest failure
  → `{loaded:false, entryCount:0, empty index}`, failure not cached
  (retryable), `resetWordNetCache()` test hook. UI helpers:
  `isThesaurusMode`, `lookupThesaurusMode(index, mode, word, opts)`,
  `thesaurusSummary(index, word)` (all relations + POS + known flag),
  `lexiconWords(index)` (145k alphabetical list feeding
  alliteration/pattern modes). Exported via `src/wordlab/index.ts`;
  `lexicon.ts` header updated. FlowView unchanged.
- `tests/wordlab.test.ts` — +8 tests (29 total).

## Integration notes for coordinator
- Word Lab sheet: on first open of a thesaurus mode call
  `const {index, loaded} = await loadWordNetLexicon()`; if `!loaded`
  show an honest "thesaurus unavailable" state (results will be []).
  Then `lookupThesaurusMode(index, mode, word)` per query — index is
  cached module-wide, parse cost paid once (~1.5 s in Node test env
  for 10.6 MB; on-device unverified — lazy so it never blocks startup).
- Vite copies `public/` to the bundle root, so `/wordnet.tsv` and
  `/wordnet-LICENSE.txt` should land in dist + APK assets; please
  confirm both are present in the checkpoint APK (not verified here —
  no build run, other streams in flight).
- `lookupRelation` default limit 50 alphabetical; related lists for
  common adjectives run 50–70, pass a higher `limit` if the sheet
  scrolls. Unknown word → `[]` / `known:false`, never guessed.

## Tests
`npx vitest run tests/wordlab.test.ts` → **29/29 passed**, including
loader success/cache, HTTP-404 + fetch-throws + empty-asset failure
paths with retry, mode helpers, and compiled-TSV spot checks against
the real asset (notice present, >100k words, happy → glad/felicitous,
hot antonym = cold, cold antonyms contain hot).
`python3 reference/wordnet_compile.py --check` → OK (same spot checks).
`npx tsc --noEmit` → no errors in S1 files (one in-flight error in
`tests/journal.test.ts`, stream S5, not touched).
