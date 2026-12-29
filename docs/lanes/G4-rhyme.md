# G4 — Rhyme quality + Word Lab/flow depth (2026-12-28)

Scope honored: `src/wordlab/**`, `src/components/WordLab.tsx`,
`src/components/FlowView.tsx`, `tests/wordlab.test.ts`, this note.
No native/cpp change (see ranking note), no version bump, no commit.

## What was thin (inspection findings)

1. **Internal rhymes did not exist.** Native groups lines by end
   word only; TS wordlab had no phonetics at all. RESEARCH-UI-UX
   promised "end words + internal rhymes highlighted in place".
2. **Slang was unknown to the engine.** Checked candidates against
   bundled `cmudict.tsv` (126,052 words): finna, bruh, fam, homie,
   shawty, bussin, rizz, lowkey, deadass, yeet, swag, adlib and
   most dropped-g forms (flexin, cappin, grindin…) are absent, so
   rhyme search returned nothing and analysis flagged estimated
   unless Jane taught each word by hand.
3. **Ranking:** native sort is score desc → syllable closeness →
   alphabetical; perfect and multisyllabic share score 1.0, so a
   full multi-vowel tail match interleaves with single-vowel
   perfect rhymes by spelling. Within-kind strength (shared tail
   phonemes) is not considered anywhere.
4. **Flow:** stress strip silently dropped syllables if the stress
   string was shorter than the syllable count; pattern label was
   aria-only, never displayed; line text truncated with ellipsis,
   hiding end-of-bar content.
5. **Thesaurus memory:** measured on the real 10.6 MB asset
   (node --expose-gc, build VM): retained index heap **~106 MB**
   (152,921 entries, 724,164 relation mentions, 124,435 distinct
   relation words — every mention was its own string object, plus
   100k+ empty arrays). Parse+index ~3.5 s total (already chunked
   by D2, so non-blocking, but retained memory was the problem).

## What shipped

- **`src/wordlab/phonetics.ts`** (new): original TS mirror of the
  native rhyme semantics — ARPABET parse with native validation
  rules, rhyme tail, classify perfect/multisyllabic/slant/
  assonance/none, strictness gating (NaN = 0.7), kind scores,
  shared-tail strength, stable candidate re-rank (multisyllabic >
  perfect > slant > assonance, native order preserved within a
  kind), phonetic onset. Unknown/invalid pronunciations parse to
  null; nothing is guessed from spelling.
- **`src/wordlab/slang.ts`** (new): hand-authored seed, **162
  entries** (reductions, address terms, general slang, money/
  street/car terms, music craft, 55 dropped-g verb forms), each
  with ARPABET + gloss. Checked against cmudict.tsv; a test pins
  that the seed only adds words the dictionary lacks, with one
  documented exception: `ong` (dictionary = surname AO1 NG; seed =
  slang "on god" AA1 N G AA1 D, gloss says so). Ambiguous letter
  abbreviations (fr, ep) deliberately excluded — user override is
  the right source. Artist/stage names excluded for the same
  reason. `mergePronunciationOverrides(user)` puts seed under user
  overrides; user always wins.
- **`src/wordlab/internal.ts`** (new): internal-rhyme family
  detection over lines with highlight offsets into the original
  text. Same classification/strictness as native; families need
  ≥2 members with ≥1 non-end member (pure end chains = scheme,
  opt-in flag); identical-word repetition never links; function
  words excluded by default (pronouns eligible); family kind =
  weakest link; unknown words reported with known/total coverage;
  token cap reported via `truncated`, never silent. Pair search
  bucketed by tail-start vowel.
- **WordLab.tsx**: rhyme search sends seed-under-user overrides
  (seed words are known queries and appear as candidates);
  results re-ranked by kind; alliteration uses phonetic seed
  onsets mapped into orthographic onset space (cuz→k, whatchu→w);
  override editor prefills seed pronunciation, labels built-in vs
  yours, and states that deleting a user override returns to the
  seed.
- **FlowView.tsx + flow.css**: internal-rhyme members underlined
  in family color with kind/members tooltip; header states family
  count and exact coverage ("Checked X of Y words with a known
  pronunciation (slang seed + taught words); the rest are never
  guessed"); stress pattern label displayed; multi-bar span shown;
  line text wraps instead of truncating. New optional props
  `pronunciations` (user overrides) and `strictness`, additive.
- **flow.ts**: stress cells padded with honest `unknown` cells
  when stress digits < syllables; pattern label refuses to
  classify around unknown cells; `stressPattern` on the line model.
- **lexicon.ts / wordnet.ts**: string interning + one shared
  frozen empty relation list in `buildLexiconIndex`, one intern
  table shared across chunked-parse slices. Retained index heap
  **~106 MB → ~47 MB** measured with the shipped code; lookup
  behavior and chunked-vs-sync equality unchanged (existing tests).

## Tests (exact)

- `./node_modules/.bin/vitest run tests/wordlab.test.ts` —
  **58/58 passed** (29 pre-existing + 29 new: phonetics parse/
  classify/strictness/strength, candidate re-rank, slang validity
  + CMUdict-absence pin + override precedence + seed rhyme sanity
  + onset grouping, internal rhyme on known bars incl. offsets/
  punctuation/cross-line/repetition/function-words/strictness/
  weakest-link/unknown-coverage/seed-provider/truncation, flow
  stress padding + pattern, lexicon interning).
- `./node_modules/.bin/tsc --noEmit` — no errors in G4 files;
  10 pre-existing/concurrent errors in `tests/audio.test.ts`
  (unused imports, another lane) reported, not fixed.
- C++ host test not run: native/cpp untouched. Native ranking
  sort deliberately not changed: 22 rhymeSearch golden vectors
  plus the Python reference pin its order; a tail-shared-phoneme
  tiebreak there is a good follow-up lane (C++ + reference +
  regenerate vectors together), not a drive-by.

## Coordinator wiring still needed (outside G4 files)

1. **Analysis path seed merge:** CanvasScreen passes raw user
   overrides to `analyzeText`; merging `mergePronunciationOverrides`
   there (and passing `pronunciations` + `strictness` to FlowView)
   makes slang lines stop reading "estimated" and widens internal
   coverage to taught words. WordLab search already merges.
2. **Dictionary-wide internal rhyme** needs a pronunciation
   provider backed by CMUdict (native bridge lookup or analysis
   contract extension). `findInternalRhymes` already accepts any
   provider; today coverage is seed + taught words and the UI
   states the exact count.

## Residual risks

- Seed pronunciations are one author's ear for common forms;
  regional variants exist (e.g. whatchu, ong). Mitigation: gloss
  transparency + user override always wins + seed only fills gaps.
- Internal families use union-find chaining like native grouping;
  at loose strictness a slant/assonance chain can merge large
  groups. Weakest-link kind labeling keeps that honest.
- Interned strings may retain their source chunk text (V8 sliced
  strings); retained heap measured at 47 MB includes this.
- FlowView line wrap changes layout for long bars (intentional:
  highlights must be visible); needs Jane's on-device eye.
- No DOM render test for FlowView/WordLab (suite convention);
  verified by tsc + pure-logic tests only.
