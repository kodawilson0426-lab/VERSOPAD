# J1 — Native rhyme ranking: shared-tail strength tiebreak (2026-12-28)

Scope honored: `native/cpp/**`, `reference/**`,
`src/wordlab/phonetics.ts`, `tests/wordlab.test.ts`, this note.
No commit/push/version bump. Contract JSON shape unchanged
(no new fields; ordering only).

Follow-up from G4: the native sort was score desc → syllable
closeness → alphabetical, so multisyllabic and perfect (both
score 1.0) interleaved by spelling, and within-kind tail strength
was considered nowhere native; TS re-ranked kinds for display but
could not recover strength order (or candidates the native limit
had already truncated in the wrong order).

## New candidate ordering (C++, Python reference, TS mirror agree)

1. **Kind rank desc** — multisyllabic > perfect > slant >
   assonance. Subsumes the old score-desc key and splits the
   perfect/multisyllabic 1.0 tie the way the TS re-rank did.
2. **Shared-tail strength desc** — tail phonemes shared with the
   query, counted as the longer of the run from the tail start
   and the run from the word end (base phonemes, stress ignored),
   max over pronunciation pairs achieving the best kind. Exactly
   TS `sharedTailPhonemes` semantics, uncapped. Kind dominates:
   a lower-kind pair sharing more tail never raises strength,
   and a `none` match reports strength 0.
3. **Syllable closeness** to the query's first pronunciation
   (unchanged).
4. **Alphabetical** (unchanged; words unique, so total order,
   independent of dictionary iteration order).

Deliberate non-carries from TS `rhymePairStrength`: its 15 cap
(a packed-tuple encoding artifact — ordering here compares the
raw count) and its stress-pattern-identity term (that ordering
serves internal-rhyme families; adding it to candidates would
reorder equal-tail results beyond this lane's mandate, e.g.
`a`/`the` vs `blood`/`run` in search-love-low-strictness).
Documented in `phonetics.ts` so the divergence is explicit, not
drift.

`rankRhymeCandidates` (TS) is now the identity on native output
and stays as a safety net for candidate lists from other sources
(older native builds, merged lists); it preserves within-kind
native strength order exactly. A test pins the identity.

## Implementation

- **C++** (`analysis.cpp/.h`): `sharedTailPhonemes` +
  `bestMatch` (kind + strength, no multisyllabic early exit —
  another alternate pair can share a longer identical tail;
  pronunciation counts capped at 16/word, common case one pair).
  `rhymeSearch` carries strength in an internal wrapper until
  ordering/truncation done; public `RhymeCandidate` and JSON
  unchanged. Analysis grouping still uses best kind only.
- **Python** (`analysis_reference.py`): `shared_tail_phonemes` +
  `_best_match` mirror; `_shared_tail` ordering key stripped
  before return. Ambiguity-notes sort description updated.
- **TS** (`phonetics.ts`): comments only — mirror docs updated to
  the new native order, re-rank documented as safety net.

## Golden vectors (deliberate regeneration)

Regenerated `golden_vectors_v2.json` via
`python3 reference/analysis_reference.py --vectors-v2`.
Diff vs previous file: **0 existing cases changed** (pure
additions, 0 deleted lines), 55 → 58 cases. The three added
cases pin the new ordering, each constructed so the old sort
orders differently:

- `search-slant-shared-tail-strength` — cat + override
  `zattat` Z AE1 T AH0 T (slant, shares AE T = 2) before
  cast/last (slant, share 1), despite extra syllable/spelling.
  Old order: cast, last, zattat.
  New: bat, flat, hat, **zattat, cast, last**.
- `search-assonance-shared-tail-strength` — cat @0.4 + override
  `zatta` Z AE1 T AH0 (assonance, shares 2) before cab/can/cap/
  tag (share 1); slant cast/last still above all assonance
  (kind dominates strength).
  New: bat, flat, hat, cast, last, **zatta**, cab, can, cap, tag.
- `search-multisyllabic-before-perfect` — fixture gained
  `present` with two pronunciations (P R EH1 Z AH0 N T /
  P R IH0 Z EH1 N T; checked inert for every other case);
  override `zpresent` matches the multi-vowel tail
  (multisyllabic), `asent` the single-vowel tail (perfect).
  Both score 1; multisyllabic first even though asent is
  alphabetically first and syllable-closer. Old order reversed.

Real-dictionary spot check (Python reference over bundled
cmudict, 124,128 words): search "shining" slant segment now
starts lightning, brightening, drycleaning, … (shared tail 3)
before biding, biking, binding, … (shared 2); old sort led with
the alphabetical 2-syllable shared-2 group.

## Tests (exact)

Baseline before change: Python 20, C++ host 94 (39 v1 + 55 v2),
vitest wordlab 58.

- `cd reference && python3 -m unittest test_analysis_reference`
  — **22/22 passed** (20 + shared-tail known cases +
  stronger-tail-first ordering assertions mirroring the golden
  cases; one sort test renamed to the new key order).
- `g++ -std=c++17 -Wall -Wextra -I native/cpp
  native/cpp/analysis.cpp native/cpp/tests/host_test.cpp`
  then host test — **97/97 passed** (39 v1 + 58 v2), no warnings.
- `./node_modules/.bin/vitest run tests/wordlab.test.ts` —
  **60/60 passed** (58 + J1 shared-tail known cases + re-rank
  identity on native order).
- `./node_modules/.bin/tsc --noEmit` — no errors in J1 files;
  5 errors in concurrent lanes' files (`src/audio/beatStore.ts`,
  `src/components/PerformanceStrip.tsx`, unused vars) reported,
  not fixed (outside scope; tree has other lanes in flight).

## Coordinator wiring still needed (outside J1 files)

1. `docs/CONTRACT.md` (~line 139) still documents the old sort
   ("score desc, then syllables closeness, then alphabetical");
   update to kind rank → shared tail → closeness → alphabetical.
2. Any UI copy or docs describing rhyme result order should
   match; no code change needed — WordLab already displays
   native order through the (now identity) re-rank.

## Residual risks

- `bestMatch` scans all alternate pairs (≤16×16 worst case per
  candidate, tails ≤64 phonemes) where `bestKind` could early-
  exit on multisyllabic. Bounded and small next to the existing
  full-dictionary classify scan; no device timing measured.
- Ordering change is user-visible in WordLab results (intended);
  needs Jane's on-device eye like any ranking change.
