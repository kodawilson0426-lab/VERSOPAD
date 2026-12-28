# L1 — Dictionary asset (M1, 2026-12-28)

Deliverables (lane ownership per docs/CONTRACT.md M1 addendum):

- `reference/cmudict_compile.py` — original, dependency-free Python
  compiler + validator.
- `android/app/src/main/assets/cmudict.tsv` — compiled dictionary
  asset, contract format `word<TAB>PHONEME PHONEME...`.
- This file — source + license evidence.

## Source (canonical, pinned)

- Repository: https://github.com/cmusphinx/cmudict
  (CMU US English Dictionary, maintained by the Speech Group, School
  of Computer Science, Carnegie Mellon University; default branch
  `master`).
- Pinned commit: `74790861f652b15e4ac49015a90074ad62a27690`
  (master HEAD on 2026-12-28; pinning makes the asset reproducible
  and this license evidence exact).
- Dictionary file:
  https://raw.githubusercontent.com/cmusphinx/cmudict/74790861f652b15e4ac49015a90074ad62a27690/cmudict.dict
  - 3,618,488 bytes, 135,166 lines
  - sha256 `81917843c7f44ce2b094ac63873c2c7a4cf802040792c455ba3ca406891c3d22`
- License file:
  https://raw.githubusercontent.com/cmusphinx/cmudict/74790861f652b15e4ac49015a90074ad62a27690/LICENSE
  (human-readable: https://github.com/cmusphinx/cmudict/blob/master/LICENSE)
  - 1,754 bytes
  - sha256 `bd4ce8e44170a5f9f481310ca85c51de3c4f851a65e679b40e603b143bd3542a`
- Retrieved 2026-12-28 by `reference/cmudict_compile.py` itself
  (urllib, proxy from environment). Raw files are cached in
  `/tmp/versopad-cmudict-cache/` — outside the repo, never committed.
  `.gitignore` needs no change for this lane: the compiled TSV is not
  ignored (`git check-ignore` exit 1) and the raw cache never enters
  the tree. If a future maintainer wants an in-repo cache, they must
  add a gitignore entry first (coordinator-owned decision).

## License verification (from the source itself)

Verdict: **permissive — BSD-2-Clause-style.** Redistribution and use
in source and binary forms, with or without modification, are
permitted subject to two notice-retention conditions. GitHub's
license detector labels the repo "Other (NOASSERTION)" only because
of the extra funding/acknowledgement paragraph and the sentence
"The contents of this file are deemed to be source code."; the grant
itself is the standard 2-clause BSD grant. The repo README
additionally states: "Use of this dictionary for any research or
commercial purpose is completely unrestricted."

Obligations for VersoPad:

1. Source redistribution (our committed `cmudict.tsv` is derived
   data; upstream deems the dictionary file contents source code):
   retain the copyright notice, conditions, and disclaimer. This
   file does that in-repo; **Lane 8 / coordinator: also record it in
   LICENSES.md** (contract: "license verified + recorded in
   LICENSES.md by lane 1/8" — LICENSES.md is Lane 8-owned, so L1
   flags it rather than editing).
2. Binary redistribution (the APK): reproduce the copyright notice,
   conditions, and disclaimer in the documentation and/or other
   materials provided with the distribution. LICENSES.md in the repo
   covers the source side; if the APK is ever distributed beyond
   Jane's own device, ship the notice with it (e.g. an in-app
   About/Licenses screen or accompanying docs).

The compiler enforces this at build time: it downloads LICENSE
alongside the dictionary and refuses to compile unless the expected
permissive markers are present, so an upstream license change fails
loudly instead of silently shipping data under unknown terms.

Exact upstream LICENSE text (verbatim, 1,754 bytes, sha256 above):

```
Copyright (C) 1993-2015 Carnegie Mellon University. All rights reserved.

Redistribution and use in source and binary forms, with or without
modification, are permitted provided that the following conditions
are met:

1. Redistributions of source code must retain the above copyright
   notice, this list of conditions and the following disclaimer.
   The contents of this file are deemed to be source code.

2. Redistributions in binary form must reproduce the above copyright
   notice, this list of conditions and the following disclaimer in
   the documentation and/or other materials provided with the
   distribution.

This work was supported in part by funding from the Defense Advanced
Research Projects Agency, the Office of Naval Research and the National
Science Foundation of the United States of America, and by member
companies of the Carnegie Mellon Sphinx Speech Consortium. We acknowledge
the contributions of many volunteers to the expansion and improvement of
this dictionary.

THIS SOFTWARE IS PROVIDED BY CARNEGIE MELLON UNIVERSITY ``AS IS'' AND
ANY EXPRESSED OR IMPLIED WARRANTIES, INCLUDING, BUT NOT LIMITED TO,
THE IMPLIED WARRANTIES OF MERCHANTABILITY AND FITNESS FOR A PARTICULAR
PURPOSE ARE DISCLAIMED.  IN NO EVENT SHALL CARNEGIE MELLON UNIVERSITY
NOR ITS EMPLOYEES BE LIABLE FOR ANY DIRECT, INDIRECT, INCIDENTAL,
SPECIAL, EXEMPLARY, OR CONSEQUENTIAL DAMAGES (INCLUDING, BUT NOT
LIMITED TO, PROCUREMENT OF SUBSTITUTE GOODS OR SERVICES; LOSS OF USE,
DATA, OR PROFITS; OR BUSINESS INTERRUPTION) HOWEVER CAUSED AND ON ANY
THEORY OF LIABILITY, WHETHER IN CONTRACT, STRICT LIABILITY, OR TORT
(INCLUDING NEGLIGENCE OR OTHERWISE) ARISING IN ANY WAY OUT OF THE USE
OF THIS SOFTWARE, EVEN IF ADVISED OF THE POSSIBILITY OF SUCH DAMAGE.
```

## Compilation rules (reference/cmudict_compile.py)

- Input: cached/downloaded raw `cmudict.dict` (or `--raw PATH` for a
  local file; license check is then the caller's responsibility and
  the script says so). `--offline` uses cache only; `--check`
  validates the existing TSV without rewriting.
- Words lowercased; alternate-pronunciation suffix `(2)`, `(3)`, ...
  stripped so alternates are repeated lines under the base word.
- Trailing ` # comment` annotations stripped (22 upstream lines,
  e.g. `aalborg AO1 L B AO0 R G # place, danish`).
- Exact duplicate (word, phonemes) pairs dropped, first wins
  (2 upstream: `mormonism(2)` and `tribalism(2)` were identical to
  their primary pronunciation).
- Stable sort by word only: pronunciation order within a word is
  upstream order, so the first line for a word remains the primary
  pronunciation (contract reads syllables/stress from the first).
- Every phoneme token validated against the ARPABET inventory:
  vowels (AA AE AH AO AW AY EH ER EY IH IY OW OY UH UW) must carry
  a stress digit 0/1/2; consonants must not. Any malformed line,
  unknown phoneme, or bad encoding is a hard error with a line
  number — nothing is silently skipped or guessed.
- Output written atomically (temp file + rename), then re-read from
  disk and re-validated; sha256 must match the in-memory compile.

## Compiled asset — validation results (2026-12-28)

`android/app/src/main/assets/cmudict.tsv`:

- 135,164 entries (lines); 126,052 unique words;
  9,112 alternate-pronunciation lines.
- 3,590,767 bytes (3.5 MiB); sha256
  `89aea300326dba60e226cc87e5ae6e741ee88afe313c6bc224af4b4344fd8d15`.
- UTF-8, LF endings, final LF, exactly one TAB per line, all words
  lowercase, no `(n)` suffixes remain, sorted non-decreasing by word
  (verified by the compiler's validator and independently with a
  separate Python check: sorted, one-tab, lowercase, 0 bad phoneme
  tokens; stress-digit histogram 0:163,869 / 1:137,075 / 2:33,258).
- Spot checks (all present, correct ARPABET):
  - `cat` → `K AE1 T`
  - `rhyme` → `R AY1 M`
  - `orange` → `AO1 R AH0 N JH`, alternate `AO1 R IH0 N JH`
  - `unbelievable` → `AH2 N B AH0 L IY1 V AH0 B AH0 L` (5 syllables)
  - Also verified: `read` (R EH1 D / R IY1 D), `live`
    (L AY1 V / L IH1 V), `verse`, `hook`, `chorus`.
- Failure-mode tests actually run: unknown phoneme token and
  word-only line both rejected with exit 1 and line numbers; a
  synthetic mini-dictionary exercised lowercasing, comment stripping,
  alternate stripping, and duplicate dropping; `verify_license`
  rejects a non-permissive license text. `--check` and `--offline`
  (cache reuse) both pass and reproduce the identical sha256.

## Edge cases downstream lanes must handle

- **8 vowel-less entries** kept verbatim from upstream:
  `'fs' F S`, `'hm' HH M`, `'hmm' HH M`, `'hmmm' HH M`, `'mm' M`,
  `'sh' SH`, `'shh' SH`, `'ths' TH S` (words shown without quotes in
  the TSV; leading apostrophe is part of the word). Zero syllables,
  empty stress string, no rhyme tail. C++ `setDictionary`/analysis
  must not crash or divide by zero on these (contract already
  requires never crashing on bad data); Python reference must match.
- Word charset is `a-z` plus apostrophe (8,183 occurrences),
  hyphen (1,066 words, e.g. hyphenated compounds), and period
  (127 words, abbreviations). Analysis word tokens are `[A-Za-z']+`,
  so hyphen/period entries will not match a lookup token directly
  unless the engine also indexes a stripped variant — Lane 2's
  decision; data is kept faithful to upstream either way.
- 15 entries start with an apostrophe (`'bout`, `'cause`, `'til`,
  ...); lookup normalization should preserve a leading apostrophe
  if it wants to hit them.

## Commands

```sh
cd ~/workspace/universal-creative-writing-studio
python3 reference/cmudict_compile.py            # download/cache + compile + validate
python3 reference/cmudict_compile.py --offline  # cache only (no network)
python3 reference/cmudict_compile.py --check    # validate existing TSV only
```

First run note: one transient download timeout was observed and
succeeded on retry; the pinned-commit cache makes later runs
network-free with `--offline`.
