# VersoPad — Licenses and Attribution

VersoPad's own code, design, icons, and content are original (Tier A,
see `ARCHITECTURE.md`). Everything below is Tier B: open source used
directly for commodity infrastructure, license-gated per plan §9
(permissive license only — MIT / Apache-2.0 / BSD / ISC / public
domain — maintained, no generic look imposed, wrapped behind our
adapters). Tier C (GPL/AGPL, paid extensions, competitor code/assets,
asset packs) never ships.

Verification method (2026-12-28, Lane 8): versions and licenses read
from the project's `package.json` / `package-lock.json` as landed by
Lane 2, cross-checked with `npm view <pkg>@<version> version license`
for each direct dependency. Items marked **verify at integration** were
not yet present in `package.json` when checked (parallel lanes still
landing); the coordinator must confirm the final resolved versions
against this table before the M0 build is called done, and update any
row that changed.

Attribution rule for distribution: retain each package's copyright and
license notices. Full license texts ship inside the packages themselves
(`node_modules/<pkg>/LICENSE*` for npm packages; the Android artifacts
for AndroidX/Kotlin) and must be preserved in any distributed build
that includes them. MIT/Apache-2.0/0BSD require notice retention, not
source disclosure.

## Runtime dependencies (ship in the APK)

| Package | Version | License | Used for |
|---|---|---|---|
| @capacitor/core | 9.2.1 | MIT | Capacitor runtime / plugin bridge |
| @capacitor/android | 9.2.1 | MIT | Android platform runtime |
| @capacitor/app | 9.0.3 | MIT | App lifecycle / back-button plugin. Note: Capacitor plugins version independently of core — there is no `@capacitor/app@9.2.1` (verified: npm 404); 9.0.3 is the current 9.x plugin release |
| react | 19.3.1 | MIT | UI layer |
| react-dom | 19.3.1 | MIT | UI layer (WebView DOM) |
| prosemirror-model | 1.26.0 | MIT | Editor document model primitives |
| prosemirror-state | 1.4.4 | MIT | Editor state primitives |
| prosemirror-view | 1.46.0 | MIT | Editor view primitives |
| prosemirror-commands | 1.7.3 | MIT | Editor commands |
| prosemirror-history | 1.5.3 | MIT | Undo/redo history |
| prosemirror-keymap | 1.2.3 | MIT | Key bindings |

Transitive runtime dependencies resolved in `package-lock.json`
(2026-12-28):

| Package | Version | License | Pulled in by |
|---|---|---|---|
| prosemirror-transform | 1.14.0 | MIT | prosemirror-state/view/commands/history |
| orderedmap | 2.1.1 | MIT | prosemirror-model |
| rope-sequence | 1.3.4 | MIT | prosemirror-history |
| w3c-keyname | 2.2.8 | MIT | prosemirror-keymap |
| scheduler | 0.28.0 | MIT | react-dom |
| tslib | 2.9.1 | 0BSD | Capacitor packages |

Checked but **not adopted** in M0: `prosemirror-schema-basic` and
`prosemirror-inputrules` (both MIT) — the editor schema is our own
(Tier A); add a row here first if a later milestone adopts them.

## Native / platform components

| Component | License | Used for |
|---|---|---|
| AndroidX libraries (activity 1.13.0, appcompat 1.8.0, coordinatorlayout 1.3.0, core 1.19.1, fragment 1.9.1, core-splashscreen 1.2.0, webkit 1.17.1, window 1.5.1 — `android/variables.gradle`, verified at integration) | Apache-2.0 | Android app shell |
| Kotlin standard library 2.2.10 (AGP 9.4.1 built-in Kotlin, verified in build) | Apache-2.0 | Kotlin plugin code |
| SQLite (Android platform) | Public domain | Native document storage |
| LLVM libc++ (NDK r27c, statically linked via `-DANDROID_STL=c++_static`, verified at integration) | Apache-2.0 with LLVM exceptions | C++ analysis core |

## Build-time / development dependencies (do not ship in the APK)

As resolved in `package.json` / `package-lock.json` on 2026-12-28
(Lane 2); licenses confirmed via `npm view` at the listed versions.
Final lockfile verified unchanged at integration (2026-12-28).

| Package | Version | License | Used for |
|---|---|---|---|
| @capacitor/cli | 9.2.1 | MIT | `cap sync` / project generation |
| vite | 8.4.6 | MIT | Web build |
| @vitejs/plugin-react | 6.4.0 | MIT | React build plugin |
| typescript | 7.1.2 | Apache-2.0 | Type checking / compilation |
| vitest | 5.1.2 | MIT | TS unit/contract tests |
| @types/react | 19.3.4 | MIT | React type definitions |
| @types/react-dom | 19.3.0 | MIT | React DOM type definitions |

Dev transitive dependencies (from `package-lock.json`, 2026-12-28) are
predominantly MIT, with ISC, Apache-2.0, BSD-3-Clause, and Unlicense
entries — plus two license families outside the plan's Tier B list that
the coordinator should explicitly accept or replace, noting they are
**build-time only and do not ship in the APK**: BlueOak-1.0.0
(permissive; e.g. `glob`, `minimatch`, `rimraf`, `tar` via the
Capacitor CLI toolchain) and MPL-2.0 (`lightningcss` 1.33.0, a Vite
transitive dependency; file-level copyleft that does not extend to
code merely processed by the tool, and no lightningcss code is bundled
into the app output). If the gate is applied to build tools as strictly
as to shipped code, these need a decision before M0 is called done.

Toolchain (not distributed): Node.js (MIT), Temurin JDK 21
(GPL-2.0 with Classpath Exception — build tool only, not shipped),
Android SDK/NDK and Gradle (Apache-2.0), Python 3 (PSF License,
reference implementation only, not shipped).

## Datasets and assets

- **CMUdict pronunciation dictionary (M1, ships in the APK).** Compiled
  by our `reference/cmudict_compile.py` into our own asset format
  (`android/app/src/main/assets/cmudict.tsv`: lowercase word + ARPABET
  phonemes with stress digits). Our compiler code and format are
  original (Tier A); the pronunciation data itself is the one stated
  dataset exception (Tier B open dataset, plan §9).
  License verified from source by Lane 1 (docs/lanes/L1-dictionary.md):
  Copyright (C) 1993-2015 Carnegie Mellon University, BSD-2-Clause-style
  grant (redistribution/use in source and binary forms permitted with
  notice retention), source cmusphinx/cmudict pinned commit
  74790861f652b15e4ac49015a90074ad62a27690. Full verbatim license text
  ships in the APK at assets/cmudict-LICENSE.txt and in the lane doc.
  135,164 entries / 126,052 unique words compiled into our TSV format.
- **Princeton WordNet 3.1 (Word Lab thesaurus, ships in the APK).**
  Compiled by our `reference/wordnet_compile.py` into our own TSV format
  (`public/wordnet.tsv`, 10,569,032 bytes, 152,921 entries; Vite copies
  `public/` into the bundle root, so it lands at `dist/wordnet.tsv` and
  in the APK under `assets/public/wordnet.tsv` via Capacitor `cap sync`,
  lazy-loaded by `src/wordlab/wordnet.ts`). Source archive:
  https://wordnetcode.princeton.edu/wn3.1.dict.tar.gz, SHA-256
  `3f7d8be8ef6ecc7167d39b10d66954ec734280b5bdcd57f7d9eafe429d11c22a`
  (pinned in the compiler; compile refuses on mismatch). License
  verified from the header embedded in the archive's data files
  (docs/lanes/S1-wordlab.md): permission to use, copy, modify and
  distribute for any purpose without fee or royalty, provided the
  copyright notice and disclaimer appear on ALL copies including
  modifications; "WordNet 3.1 Copyright 2011 by Princeton University.
  All rights reserved."; provided "AS IS" without warranties; the name
  of Princeton University / Princeton may not be used in advertising or
  publicity (we do not); title to copyright remains with Princeton
  University. Notice compliance: full notice + disclaimer reproduced
  verbatim in `public/wordnet-LICENSE.txt` (ships alongside the TSV)
  and as `#` header comments in `public/wordnet.tsv` itself.
- **No other datasets.** Hunspell dictionaries vary by dictionary —
  check each before any adoption.
- **No external assets:** no stock images, icon packs, downloaded
  fonts, sound packs, templates, or outside sample text. Icons are our
  own SVG set; fonts are Android system fonts. Nothing to attribute.
- **Never ship (Tier C):** GPL/AGPL code (e.g. aubio), Tiptap paid
  extensions, competitor code/assets/layouts, external asset packs.

## Audit note

M9 (release) includes a full dependency/license audit against the final
lockfile and Gradle resolution. This file is the running record: any
new dependency, dataset, or asset source gets a row here — with license
verified — before it is adopted, not after.
