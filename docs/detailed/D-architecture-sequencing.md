# VersoPad — Detailed Plan Lane D: Architecture & Sequencing (M10–M15)

Prepared 2026-12-28 (EST) as the detailed architecture/sequencing companion to
`docs/PLAN-M10-M15.md`. Inputs read in full: `PLAN-M10-M15.md`, `docs/CONTRACT.md`
(v1 + M1 v2 addendum + tonight v3 universal addendum), `ARCHITECTURE.md`, and
`STATE.md`. **Plan only — nothing here is built or approved until Jane says go.**
Where this document and `PLAN-M10-M15.md` disagree on scope, the plan wins on
*what* and this document wins on *how it is sequenced and integrated*; conflicts
are flagged to the coordinator, never silently resolved in code.

Baseline note: `STATE.md` records 1.2.0 as the last built checkpoint (vitest
1195/1195, C++ 97/97, verify-apk 8/8, R8 unsigned smoke passed, nothing
device-verified). This lane was briefed to plan additive migration **from
1.2.1**; §3 therefore treats 1.2.1 as the shipped baseline and makes every
migration step idempotent from 1.2.0 as well, so the plan is correct whichever
of the two Jane actually has installed. No migration step may assume a 1.2.1-only
field exists.

Standing rules (inherited, non-negotiable, restated because every schema and
sequence below is shaped by them):

1. **Hybrid, original code.** Kotlin (native shell/storage), TypeScript/React
   (UI on ProseMirror primitives), C++ (deterministic analysis core), Python
   (reference + dataset compilers, not shipped). No Tiptap/Tailwind/shadcn/
   Lucide, no external assets, own SVG icons, system fonts (one possible
   Jane-decided exception: an open-licensed embedded font for Unicode PDF).
2. **Free open source, license-gated, three tiers.** Tier A original-only
   (identity: document model, editor behavior, rhyme/flow algorithms, Word Lab
   ranking, design, templates, lens explanations). Tier B permissive open
   source used directly behind our adapters (MIT/Apache-2.0/BSD/ISC/CC BY/
   public domain), each with a `LICENSES.md` entry and in-app attribution.
   Tier C study-only, never shipped (competitor code/assets, GPL/AGPL/LGPL
   code or data, NC-licensed material, paid extensions, asset packs).
3. **No copyrighted ingestion, ever.** The knowledge engine is rules/data
   compiled from public-domain and openly-licensed sources plus our own
   authored tables — not a neural model, never trained on copyrighted text,
   lyrics, manuals, or corpora. Copyrighted dictionaries (Oxford,
   Merriam-Webster, Cambridge, Green's, Urban Dictionary, Partridge) are
   reference-only under the clean-room verification workflow (plan §4.17):
   individual factual lookups, facts recorded, expression never copied,
   shipped gloss written originally. Scraped datasets are rejected whatever
   label they carry, because a scraper cannot grant rights it does not hold.
4. **Unbiased by design.** No genre, era, style, theory school, dialect, or
   Jane's own style is favored. Competing theories ship as alternative
   *lenses*, even-handedly explained; defaults are neutral, visible, and
   changeable; analysis describes against a chosen lens and never grades.
   Dialects and code-switching are systems, never errors.
5. **Local-first, $0 stack, no size limit.** Everything works offline in the
   APK; cloud is optional and ciphertext-only; private documents are excluded
   from search/stats/compile/cloud unless unlocked in memory. Big is fine,
   slow is not: performance budgets (§10) are build gates, not aspirations.
6. **Quality gate over breadth; verified checkpoints; Jane-approved pushes.**
   Tests actually run before anyone claims they pass; incomplete work is
   never marked finished; animations never while typing; all-Android
   responsive (9 viewports), not Note10+-only.

---

## 1. Architecture: layer responsibilities (unchanged seams, deepened)

The M0 hybrid seam is proven and is not re-litigated. M10–M15 deepen each layer
behind the same boundaries; no layer grows a second job.

| Layer | Owns | Never owns |
|---|---|---|
| **Kotlin** (`native/kotlin/**`, integrated copy `android/app/src/main/java/**`, kept byte-identical) | Capacitor plugin `VersoPadNative`; SQLite schema + migrations; dataset asset storage/versioning; Keystore credential/token store; share sheet / file picker / mic grant / back button / keyboard / haptics / S Pen plumbing; lazy dataset byte hand-off to C++ | Analysis logic; UI state; plaintext of private documents (ciphertext only passes through) |
| **TypeScript/React** (`src/**`) | Original UI/design system; ProseMirror-primitives editor; lens picker + Why inspector rendering; visualizations (scheme letters, heatmap, arc lane, Tonnetz, beat grid); genre-pack/lens-bundle data interpretation; WebCrypto private-doc encryption; export/import generators | Reimplementing analysis (renders contract results only); direct native calls outside `src/native/bridge.ts` |
| **C++** (`native/cpp/**`) | Deterministic analyzers behind the JSON contract: rhyme/prosody/scansion, pitch/scale/chord math (cents-accurate), progression/PLR graph, voice-leading checks, rhythm/groove grids, figure/style lints, form/scheme recognizers, dictionary index queries | Network; filesystem policy; UI; nondeterminism (same input + same dataset version ⇒ same output, always) |
| **Python** (`reference/**`, not shipped) | Reference implementations of every analyzer; dataset compilers (§5); golden-vector authoring; provenance/license scan tooling; diff reports | Anything in the APK; anything Jane's data touches |

Cross-cutting invariants:

- **One contract, versioned** (§4). TS types in `src/contract.ts` are generated
  from / checked against `docs/CONTRACT.md`; the coordinator owns both.
- **The archive is the SQLite row, not WebView state.** Kill-reopen must
  restore exact cursor/scroll/section/panels (plan §5.5.2, resume < 2 s).
- **Analysis never runs on the typing path.** Debounced 700–900 ms idle or on
  line commit; highlights cross-fade ≤150 ms opacity-only; no recolor under
  the caret; reduced-motion honored (plan §2.6, §5.5.3).
- **Private means private everywhere.** Any new store, index, cache, backup,
  or export path must state its private-doc behavior in its lane report;
  "forgot private" is a checkpoint-blocking defect class, not a bug ticket.
- **Data, not forks.** Genre packs, lens bundles, form templates, prompt
  decks, and declarative plugins are versioned data interpreted by one
  universal engine (§2.5–§2.6). A genre never gets its own code path.

---

## 2. Data schemas

Conventions for every schema below: ids are UUID strings minted client-side;
timestamps are epoch milliseconds; all JSON crossing the bridge is validated
on both sides (Kotlin and TS mirror each other, as metadata validation already
does in v3); unknown extension keys are preserved but bounded (the v3 metadata
bounds — ≤32 keys/object, ≤2,048-char strings, ≤200-entry arrays, ≤4 container
levels, ≤16,384 chars serialized — are the template for every extensible
object); present-but-invalid values are rejected, never silently defaulted,
except a corrupt stored row degrading to a safe default so the writing itself
always loads. Schemas are **additive**: new fields are optional with defined
defaults; no field is renamed, retyped, or removed within a major contract
version (§4).

### 2.1 Documents

Canonical document (contract v4 shape; v1–v3 fields unchanged):

```json
{
  "schemaVersion": 4,
  "id": "uuid",
  "title": "string (trimmed, max 500 chars)",
  "docType": "song|novel|poem|screenplay|journal|general",
  "genrePackIds": ["string"],
  "bodyJson": "string (serialized ProseMirror doc, §2.2)",
  "bodyText": "string (derived on save, TS side; analysis/search source)",
  "metadata": { },
  "createdAt": 0, "updatedAt": 0
}
```

- `genrePackIds` (new in v4, M10 plumbing): zero or more genre packs (§3 of
  the plan — mixable, e.g. country-rap, horror-comedy), ordered, first is
  primary for defaults. Default `[]` = neutral defaults. Genre preselects a
  visible bundle of lenses/templates/analysis profile; it never gates a tool.
  Stored as `genre_pack_ids_json TEXT NOT NULL DEFAULT '[]'` beside the v3
  `doc_type`/`metadata_json` columns.
- `metadata` extends the v3 object additively. v3 keys (`bpm`, `key`,
  `timeSignature`, `goalWords`, `tags`, `folder`, `private`, `crypto`) keep
  their exact validation. New optional keys, each strictly typed when present:
  `lensBundleId` (string), `lensOverrides` (map lensId → enabled boolean),
  `endingState` (`resolved|ambiguous|cliffhanger|final-word-event`, song/poem/
  novel), `letter` (`{addressee?, state: unsent|sent|answered}`), `nextMove`
  (string ≤280 chars, the resumption cue), `sessionIntention` (string ≤280),
  `pinned` (boolean), `seriesId` (uuid, novel series bible), `compilePresetId`
  (string). The 16,384-char serialized bound still applies; anything larger
  belongs in a table (§2.3), not metadata.
- `bodyText` derivation is unchanged in spirit and extended by node type:
  lyric/prose lines only, sections separated by one blank line, section
  labels, performance marks, and entity annotations excluded, so bar counts,
  rhyme analysis, and search stay clean. List/checklist items contribute one
  line each; link text contributes, link URL does not. The derivation is a
  pure function with golden fixtures (§9) because analysis correctness rides
  on it.
- Private documents: `bodyJson`/`bodyText` are AES-GCM ciphertext (WebCrypto,
  PBKDF2-SHA256 210k iterations, salt/iv in `metadata.crypto`), stored title
  "Private entry", unlock in-memory only, wrong passphrase = clean error,
  never a plaintext fallback. **Every new field above inherits this:** for a
  private document, `genrePackIds`, `lensOverrides`, `nextMove`, and any
  entity/snapshot/clip rows (§2.3) are either inside the encrypted payload or
  in encrypted rows — never plaintext columns that leak structure. The one
  deliberate exception is `docType` + `private` flag themselves (needed to
  render the locked library entry); the lane report must say so explicitly.

SQLite (Kotlin-owned, `versopad.db`): `documents(id, title, body_json,
body_text, doc_type, metadata_json, genre_pack_ids_json, word_count,
created_at, updated_at)` plus the v3-era `overrides(word, phonemes)` and
`saved_words(word, created_at)`. `word_count` is a stored column recomputed
on save (list view never parses bodies). Indexes: `updated_at`, `doc_type`,
`folder` (via generated column or expression index — coordinator picks at
M10 integration; either is additive).

### 2.2 Sections, blocks, marks (bodyJson)

ProseMirror doc content remains `section+`. Section node attrs grow
additively from v2/v3 `{id, kind, label}`:

```json
{ "id": "uuid", "kind": "SectionKind", "label": "string",
  "parentId": "uuid|null", "order": 0,
  "voiceId": "uuid|null", "perspective": "string|null",
  "arc": { "tension": 0.0, "energy": 0.0 },
  "chord": "string|null", "keyOverride": "string|null", "capo": 0,
  "includeInCompile": true, "status": "draft|revising|done|null",
  "povEntityId": "uuid|null", "beatIds": ["uuid"] }
```

- `SectionKind` is an open additive enum. v2: verse|hook|chorus|bridge|intro|
  outro|adlibs|notes. v3: + chapter|scene|stanza|act|part. v4 (M10): no new
  kinds (model depth is blocks/marks, below). v5 (M11): + dialogue|letter|
  call|response|vamp|drop|build (scene/character work, gospel/EDM forms).
  v6 (M12): + part/chapter/scene hierarchy is expressed via `parentId`, not
  new kinds; + slugline-adjacent kinds only if Fountain round-trip demands
  them. Unknown kinds from a newer version render as `notes` with the
  original kind preserved in attrs (forward-compatibility rule, §3.4).
- **Hierarchy (M12 novel):** `parentId` + `order` make part > chapter > scene
  a tree over the same flat section list. Invariants: parent must exist in
  the same document, no cycles, depth ≤ 4, siblings totally ordered by
  `order`. Flat documents (all of 1.2.1) are depth-0 trees — migration is
  "every section gets `parentId: null`, `order` = current position" (§3).
  Binder/board/outline/continuous-draft are four renderings of this one
  tree; restructure in any view restructures everywhere (acceptance test).
- `voiceId`/`perspective` (M11): per-section character voice (entity ref,
  §2.3) and perspective tag; per-line override via mark (below). Powers
  per-voice rhyme profiles and dialogue tuner without forking the model.
- `arc` (M11): writer-sketched tension/energy, each 0–1, writer tags only —
  never inferred emotion scoring (plan §5.5.2 acceptance).
- `chord`/`keyOverride`/`capo` (M11): optional section metadata, validated
  like metadata `key`; transpose/Nashville views derive, never mutate text.

Block nodes inside a section (`block+`): v2/v3 paragraph|heading. v4 (M10,
the document-model decision): + bulletList|orderedList|checklist (items are
paragraphs with `checked` attr), blockquote. Deferred with reasons (plan
M10): images and footnotes — they need attachment storage, encryption, and
export semantics that must not be improvised; the schema reserves node names
`image`/`footnote` so a later additive version cannot collide. Screenplay
elements (scene heading, action, character, dialogue, parenthetical,
transition, dual dialogue) remain a *view* over Fountain-canonical text
(M12), not new block types, until the golden-vector parser suite proves a
node model round-trips losslessly.

Marks: v3 strong|em. v4: + strikethrough, underline, link (`{href}`, http/
https/mailto only, validated), performanceMark (`{kind: breath|longPause|
push|hold|flat|whisper|shout|pitchUp|pitchDown}`, rendered in gutter, exported
in take sheet, excluded from bodyText), motif (`{motifId}`), entityRef
(`{entityId}`), voice (`{voiceId}`), comment (`{commentId}`, body in §2.3
table so comments survive export choices). Marks never carry prose payloads
beyond bounded attrs — payloads live in tables.

### 2.3 Entities and auxiliary stores (storage unification, M10)

The 1.2.1 fragmentation (plan §0) — entities/snapshots/clips/inbox/settings
in plaintext localStorage, audio in IndexedDB — is the M10 data-safety core.
Target: everything durable in SQLite behind the bridge; localStorage keeps
only ephemeral UI state (panel open/closed, scroll) with no user content;
IndexedDB audio migrates to native files referenced by rows (or encrypted
blobs for private takes, continuing the 0.9.0 encrypted-takes work).

```sql
entities(id, doc_id NULL, series_id NULL, kind, name, aliases_json,
         attrs_json, body_json, created_at, updated_at)
  -- kind: character|place|item|magic|language|symbol|voice|motif|custom
  -- doc_id NULL + series_id set = series bible entry shared across projects
entity_links(id, entity_id, doc_id, section_id, start_offset, end_offset,
             surface_text, created_at)  -- in-draft highlighting anchors
snapshots(id, doc_id, label, kind, body_json, body_text, created_at)
  -- kind: manual|auto|branch|revision-pass|alternate-ending
clips(id, doc_id NULL, text, source_section_id NULL, created_at)  -- shelf
inbox(id, text, kind, converted_section_id NULL, created_at)
comments(id, doc_id, section_id, anchor_json, text, resolved, created_at)
takes(id, doc_id, section_id, line_index NULL, file_ref, duration_ms,
      pinned, encrypted, created_at)
beats(id, doc_id, file_ref, bpm, key, trim_start_ms, trim_end_ms,
      loop_start_ms, loop_end_ms, voice_entry_ms NULL, created_at)
settings(key, value_json, updated_at)  -- app-level, no document content
plugin_state(plugin_id, key, value_json, updated_at)  -- §2.6 sandbox store
```

Rules: every row that can reference a private document carries the document's
privacy: either the row payload is encrypted with the document key (snapshots,
clips, comments, takes of private docs) or the row is not created until
unlock and is purged from plaintext on lock. Entity highlighting never fires
in a private doc without unlock (M12 acceptance). Anchors (`entity_links`,
`comments.anchor_json`) store section id + offsets + surface text and
re-anchor by surface-text search on load; a failed re-anchor degrades to a
listed-but-unplaced annotation, never a crash or silent deletion. Backup
bundles must cover every table above plus audio files, or the UI must say
exactly what is omitted (plan M10) — coverage is tested by round-trip on a
fresh install, not asserted in prose.

### 2.4 Datasets

A dataset is a versioned, provenance-carrying, license-laned artifact compiled
at build time (§5) and shipped in the APK (no size limit, lazy-loaded by
workspace so cold start pays nothing until first use).

```json
{ "datasetId": "cmudict|oewn|webster1913|moby|scowl|freq|tatoeba|verbnet|
                framenet|slang-pd|slang-original|wiktionary-silo|authored-*",
  "datasetVersion": "semver", "sourceVersion": "pinned upstream version/date",
  "sourceHash": "sha256 of pinned source",
  "lane": "permissive|share-alike-silo|original|user-local",
  "license": "SPDX id or PD", "attribution": "string",
  "compiledAt": 0, "rowCount": 0, "formatVersion": 1 }
```

Row-level provenance is per-field, not per-entry (plan §4.16):

```json
{ "field": "pronunciation", "value": "…",
  "sourcesAgreeing": ["cmudict"], "sourcesDisagreeing": [],
  "method": "attested|derived|estimated",
  "confidence": 0.0, "lastVerified": "2026-12-28",
  "era": "string|null", "register": "string|null",
  "variety": "string|null", "conflict": false }
```

Estimated values are marked estimated everywhere they surface, including
rhyme coloring. Conflicts keep both values with sources; nothing is averaged
away. Variant spellings/pronunciations are kept as variants with variety/era
tags — the writer's profile decides display order. Dataset files live as
separate physical artifacts per lane (§5.1); Kotlin records installed dataset
versions in a `datasets(dataset_id, version, lane, hash, installed_at)` table
so an app upgrade can tell "new dataset" from "new code" and the Why
inspector can cite the exact version behind any answer.

### 2.5 Lenses and genre packs

The engine's unit is a lens (plan §4.4): one tradition's way of describing
writing, presented even-handedly beside its competitors.

```json
{ "lensId": "string", "layer": "M-L1..M-L12|E-L1..E-L12",
  "school": "string", "era": "string", "genreTags": ["string"],
  "analyzerId": "string (C++ contract operation)",
  "params": { }, "defaultEnabledFor": ["docType/genrePackId"],
  "explanation": { "what": "original wording", "assumes": "…",
                   "limits": "…", "howToDisable": "…" },
  "provenance": { "tradition": "string", "sources": ["datasetId/PD work"] } }
```

Genre pack = data + defaults, not a fork (plan §3):

```json
{ "genrePackId": "string", "docTypes": ["song"], "label": "string",
  "description": "plain language, original wording",
  "sectionKinds": ["verse","hook"], "templates": ["templateId"],
  "lensBundle": ["lensId"], "analysisProfile": { },
  "wordLabWeighting": { }, "performanceDefaults": { },
  "exportPresetId": "string", "vocabulary": { "unit": "bar|line|stanza|…" } }
```

Templates/scaffolds are original authored data (Tier A), deletable, never
mandatory, never copied template text. Lens bundles and genre packs are
shareable data files (M14) with the same schema, validated on import,
versioned (`bundleVersion`), and carrying author/license fields; importing a
bundle can never execute code (§2.6 fence applies to bundles too).

### 2.6 Plugins (declarative only, M14)

```json
{ "pluginId": "string", "pluginVersion": "semver", "name": "string",
  "author": "string", "license": "SPDX id (disclosed, checked)",
  "permissions": ["read:document-summary","write:plugin-state", …],
  "contributes": { "tools": [], "analysisViews": [], "exporters": [],
                   "promptDecks": [], "genrePacks": [], "lensBundles": [] } }
```

Hard fence (plan M14, anti-unsandboxed stance): declarative contributions
only — analysis views over contract results, exporters over the document
model, prompt decks, genre packs, lens bundles. **No arbitrary code
execution, no network, no filesystem, no access to private documents, no
access to other plugins' state.** Plugin state lives only in `plugin_state`
(§2.3), namespaced and quota-bounded. Every plugin discloses permissions and
license before enable; sandbox escape tests are M14 acceptance. If quality
does not allow v1 in M14, the API ships as design + first-party tool modules
only (cut line, §8) — a half-sandbox is worse than none.

First-party tool modules (counts, sprints, typewriter scroll, lint rules,
rhyme/stress/heatmap, teleprompter) use the same contribution shapes
internally, toggleable per workspace/genre, so the plugin surface is proven
by our own tools before any third party touches it.

---

## 3. Additive migration strategy from 1.2.1

### 3.1 Five version axes, never conflated

| Axis | Where | 1.2.1 value | Moves when |
|---|---|---|---|
| App version | `versionName`/`versionCode` | 1.2.1 | Every checkpoint |
| SQLite schema | `PRAGMA user_version` | v3-era (doc_type/metadata) | Tables/columns added |
| Document schema | `schemaVersion` in document JSON | 1 (storage) | Document shape changes |
| Body schema | ProseMirror node/mark set | section+ (v3 kinds) | Node/mark added |
| Contract version | `docs/CONTRACT.md`, analysis `schemaVersion` | v3 universal / analysis v2 | Bridge/analysis shape changes |
| Dataset versions | `datasets` table (§2.4) | cmudict, wordnet | Compiler re-run on pinned source |
| Backup bundle | bundle manifest `bundleVersion` | current | Bundle coverage changes |

A checkpoint may move several axes; each move is listed in the checkpoint
report. No axis is inferred from another (a new app version does not imply a
new document schema).

### 3.2 Migration rules (every milestone, no exceptions)

1. **Additive only.** New tables, new columns with defaults, new optional
   JSON fields, new enum values, new node/mark types. No `DROP`, no rename,
   no retype, no backfill that rewrites user text. The v3 precedent —
   column-existence-checked `ALTER`s so downgrade→upgrade re-entry is safe —
   is the required pattern for every SQLite change.
2. **Old documents open unchanged.** A 1.2.1 document loads in every later
   version with identical text; migration-on-load (like M1 wrapping top-level
   blocks in one verse section) is in-memory and never throws; the stored row
   is only rewritten on the writer's next save, in the new shape, losslessly.
3. **Idempotent and resumable.** Every migration step checks before it acts
   (column exists? table exists? rows already migrated?) and can be re-run
   after a kill mid-migration. Multi-step migrations run in one transaction
   where SQLite allows; where it does not (file moves for audio), each step
   is journaled in a `migration_state` row and resumes on next launch.
4. **Private data migrates as ciphertext.** Storage unification (M10) moves
   localStorage/IndexedDB content into SQLite; anything belonging to a
   private document is encrypted during the move or left locked — migration
   must never create a plaintext copy of private content, even transiently
   in a temp table. Plaintext localStorage originals are deleted only after
   the SQLite copy verifies (row counts + checksum of a canonical dump).
5. **Rollback = previous APK still opens the data.** Because changes are
   additive, installing the prior version over migrated data must not lose
   writing: old code ignores new columns/tables/fields. This is tested, not
   assumed (§9): fixture databases from each shipped version are opened by
   the new build, and new-build databases are opened by a simulated old
   reader that knows only the old schema.
6. **No silent repair.** Corrupt rows degrade per §2 (metadata → `{}`, unknown
   section kind → notes-with-original-preserved, unanchorable annotation →
   listed-unplaced) and are counted in a migration report the writer can
   see. Migration never deletes user content to make itself succeed.
7. **Fixtures before code.** Each milestone's migration lane first commits
   fixture databases/bundles representing 1.2.1 (and each intermediate
   checkpoint) with known content — including a private document, a
   100k-word document, entities/snapshots/clips/inbox in localStorage shape,
   IndexedDB-shaped audio refs — then writes migration code against them.

### 3.3 Per-milestone migration steps

- **M10 (contract v4):** `genre_pack_ids_json` column; §2.3 tables created;
  localStorage entities/snapshots/clips/inbox/settings imported once
  (journaled, verified, then cleared); IndexedDB audio copied to native
  files with row refs (originals kept until verification, then released);
  body schema +list/checklist/blockquote/marks (old bodies valid as-is);
  backup bundle vNext covering all tables + audio, old bundles still
  importable. DOCX import creates new documents only, never overwrites
  (standing import rule).
- **M11 (contract v5):** section attrs (voice/perspective/arc/chord/capo)
  default-null — no row rewrite; new section kinds; performance/motif/voice
  marks; rhyme overrides/manual link-unlink persisted per document (new
  `rhyme_links(doc_id, a_key, b_key, mode)` table, mode force|unlink);
  dictionary datasets re-versioned (§5) with index rebuild (§6) — datasets
  are replaceable artifacts, never migrated user data.
- **M12 (contract v6):** hierarchy attrs (`parentId`/`order`) default to flat
  order; entity `series_id` + `entity_links`; snapshots gain `kind`
  (existing rows = manual); FDX import/export is file-format work, no schema
  move. Tree migration is the named risk (plan M12): additive/lossless or it
  does not ship.
- **M13 (contract v7):** journal attachments table (photo/audio, encrypted
  when private), multiple-journal support via `docType=journal` + folder/
  series fields (no new document type), form-guide state in metadata,
  reports are computed, not stored (except writer-saved report snapshots,
  kind=`revision-pass`).
- **M14 (contract v8):** `plugin_state` table; tool-module enablement in
  `settings`; genre-pack/lens-bundle import validation; no document-shape
  change.
- **M15:** no schema change by design. Signed build installs over debug with
  data intact or a documented migration (acceptance); cloud adapters flip
  live via config, ciphertext bundle format unchanged.

### 3.4 Forward compatibility

A document, bundle, genre pack, lens bundle, or plugin manifest from a newer
version opened by an older build: known fields work, unknown fields are
preserved on re-save where the format allows (metadata extension keys,
section attrs), unknown enum values degrade visibly (never silently
reinterpreted), and the writer is told the file came from a newer version.
Export formats (TXT/MD/Fountain/DOCX/PDF/EPUB/JSON) state their fidelity:
JSON backup is exact; others are reading copies and say so.

---

## 4. JSON contract changes, versioned

Coordinator-owned (`docs/CONTRACT.md` + `src/contract.ts`); lanes implement
against a frozen contract per checkpoint and propose changes to the
coordinator — no lane edits the contract unilaterally. Compatibility rules:
requests gain optional fields with defaults; results gain fields; existing
fields never change type or meaning; error codes are additive (`NOT_FOUND`
stands; new: `VALIDATION`, `PRIVATE_LOCKED`, `DATASET_MISSING`,
`PLUGIN_DENIED`, `MIGRATION_PENDING`); every analysis result carries
`schemaVersion` and the `datasetVersions` it was computed against, so a Why
explanation can cite its evidence. Validation bounds from v1–v3 (title ≤500,
text ≤2,000,000 chars, metadata bounds) carry forward unchanged.

| Version | Milestone | Additions (all additive) |
|---|---|---|
| **v4** | M10 | Document `genrePackIds`; metadata keys (§2.1); bridge CRUD for entities/snapshots/clips/inbox/comments/settings; backup bundle manifest + coverage report; DOCX import result shape; block/mark types (list/checklist/blockquote/link/strikethrough/underline); dataset registry query (`listDatasets`) |
| **v5** | M11 | Analysis v3: rhyme families (stable slot, pattern, letter, kind incl. near/assonance/consonance/identical/eye), internal/multi chains, density per bar, stress overlay data, scheme summary; `dictionarySearch` (§6) with modes prefix/fuzzy/phonetic/rhyme/meaning/pattern; Word Lab phrase-rhyme + collect basket shapes; section voice/arc/chord attrs; performance marks; take pinning by line |
| **v6** | M12 | Hierarchy operations (move/reparent with cycle rejection); entity link queries; plot-grid/timeline derived shapes; FDX import/export; pagination result (page count, MORE/CONT'D decisions) matching PDF ±0 on fixtures |
| **v7** | M13 | Scansion/form-guide analysis (confidence + manual override round-trip); style-lens lint results (rule id, tradition label, span, explanation ref — every flag names its lens); manuscript report shapes; journal attachment CRUD; figure-detection results |
| **v8** | M14 | Tool-module registry; declarative plugin manifest + contribution validation; genre-pack/lens-bundle import/export; accessibility audit result shapes (contrast ratios per slot/theme) |

Analysis determinism: C++ and Python reference produce identical results on
shared golden vectors for every contract version; TS renders, never
recomputes. Strictness/lens parameters are explicit request fields with
neutral defaults — the same text under two lenses yields two labeled
descriptions, not a winner (bias acceptance, §9).

---

## 5. Dataset license lanes, build-time compilers, provenance

### 5.1 Four lanes, physically separated

| Lane | Contents (plan §4.12–4.14) | Shipping rule |
|---|---|---|
| **Permissive core** | Open English WordNet (CC BY 4.0), Webster 1913 raw (PD), Moby (PD), CMUdict (BSD-2 raw data only — GPL wrappers Tier C), SCOWL/ESDB ≤70 (permissive notice; >80 triggers UKACD copyright — stay ≤70), ENABLE/12dicts (PD), Google Books 1-grams (CC BY 3.0; Syntactic Ngrams NC-SA excluded), Gutenberg PD-derived frequency/collocations (strip PG trademark/boilerplate, per-ebook PD check), Tatoeba (CC BY, per-sentence attribution), VerbNet (permissive), FrameNet 1.7 (CC BY 3.0 per NLTK index — **verify upstream Berkeley license text before commercial ship**), PD slang dictionaries (Grose, Matsell, Hotten, Barrère & Leland, Farmer & Henley, Ware — verify edition, strip later forewords), Wikidata Lexemes (CC0) | Ships in APK; attribution generated into `LICENSES.md` + in-app notices from provenance, never hand-maintained |
| **Share-alike silo** | English Wiktionary (CC BY-SA 4.0 + GFDL) via wiktextract/kaikki (tool MIT, data inherits CC BY-SA); optionally ConceptNet 5.7 / wordfreq data / Etymological WordNet if a feature needs them | Own dataset file(s), own attribution + entry links, **never merged** into the permissive/original lexicon; quotations/examples of uncertain rights dropped; app must work with the silo absent (droppable without breakage — tested) |
| **Original** | Our authored tables (strata/register/variety tags, figure taxonomies, prosody templates, genre packs, lens explanations), original slang lexicon (human-authored glosses, two independent attestations, era/region/register tags, origin community credited separately from current spread, audience-risk labels, confidence + review date), original prompts/templates | Tier A; versioned with review dates; build fails if a slang entry lacks attestation/tags |
| **User-local** | Writer's own words, pronunciation overrides, slang entries, genre packs, lens bundles | Local-only personal packs labeled "your entry"; never auto-merged into shipped lexicon; exportable by the writer; private-doc rules apply |

Study-only / never ship (enforced by scan, §9): Oxford/MW/Cambridge/Green's/
Urban Dictionary/Partridge content in any form (including scraped mirrors
under any label), OpenStax Writing Guide (NC-SA trap), *Open Music Theory*
and Wikipedia/LibreTexts expression (CC BY-SA text — facts rewritten
originally are the safe path), Hutchinson (GFDL), LanguageTool core (LGPL —
optional user-run-server connector only), Harper is Apache-2.0 (evaluate
M13, measure size/perf; fallback original rule subset), GCIDE (GPL-3.0
compilation — take PD ingredients, skip the wrapper), SUBTLEX direct
(permission-needed), Brown Corpus (NC), OpenSubtitles lists, dwyl/
english-words (provenance contradiction), packaged Hunspell dictionaries
(LGPL labeling — generate from SCOWL), NLTK corpora as a bundle, AWL (NC),
music21 bundled corpus (per-item licenses — no-corpus distribution only),
Strunk & White revisions (1918 Strunk original is PD; later revisions are
not), modern translations/editions of PD treatises (Mann's Fux, Gossett's
Rameau — originals or pre-1930 translations only), Beat (GPLv3), aubio
(GPL), rhymepad (license unverified — design evidence only). Tonal (MIT) is
a Tier B candidate behind our adapter or a reference for our C++ math.

Historical slang glosses ship in a marked "historical definition (year)"
field beside a modern original gloss + content note — period slurs are
evidence, not VersoPad's voice. AAVE is a dialect system, not slang; Polari
is LGBTQ+ heritage; no mock-dialect examples. Every dataset is labeled
source + date + register in-app; no blended "truth" (Webster 1913 is dated,
WordNet US-academic, Gutenberg old/published — say so).

### 5.2 Build-time compilers (Python, `reference/`)

One compiler per dataset, same pipeline shape:

```text
pinned source (version + sha256 recorded; download is a build-machine act,
                 never an app act; app has no network in the writing path)
  -> parse (original parser code; Tier B parsers only if license-gated)
  -> normalize to canonical rows + per-field provenance (§2.4)
  -> cross-check pipeline (plan §4.16): compare each field across
     independent open sources; agreement raises confidence; single-source
     labeled; conflicts kept with both values + conflict flag
  -> clean-room verification log merge (plan §4.17): factual notes only,
     "fact verified against [reference], [date]; gloss original"
  -> lane separation check (no SA row in permissive artifact, etc.)
  -> emit binary dataset + indexes (§6) + attribution fragment
  -> diff report vs previous dataset version; golden set re-checked (§9)
```

Compiler rules: deterministic output from pinned input (same hash in ⇒ same
hash out); no network at compile time beyond the pinned fetch step, which is
manual and recorded; a source whose license cannot be verified does not
enter, however good it is; dataset updates are version bumps with changelog,
never silent edits; Wiktionary silo is filtered to English lemmas at build
time (raw dump is GBs — pin dump date + hash). Compilers are Python
reference code with their own tests; the C++/TS side only reads emitted
artifacts and validates format version + hash on load (`DATASET_MISSING` /
honest degraded mode, never a crash — the v2 dictionaryLoaded:false pattern
generalized).

### 5.3 Provenance as a product surface

Provenance is not bookkeeping; it powers the Why inspector (plan §4.8):
every color, flag, suggestion, and template can explain its tradition, its
assumptions, where it does not apply, and how to turn it off, in original
wording. `LICENSES.md` and in-app attribution screens are generated from the
same provenance records and must match (license acceptance, §9). The
editorial queue (conflicts, single-source slang, in-app "this looks wrong"
local reports) feeds dataset version bumps; conflict count is reported per
release and should trend down.

---

## 6. Dictionary index architecture (<50 ms keystroke→results)

Budget (plan §4.15, hard): **keystroke→results < 50 ms on a mid-range phone,
fully offline**, measured as query p95 over a fixed query set against the
shipped index; budget failure = build failure. Search-as-you-type from the
first character; one surface for typed/fuzzy/phonetic/rhyme/meaning/pattern
search and one-tap-from-editor lookup (long-press/select any word → sheet
with definition, pronunciation, syllables/stress, rhymes, synonyms, etymology
layer, register tags, insert/replace — without losing cursor/selection).

### 6.1 Indexes (build-time compiled, shipped, lazy-loaded)

Indexes are derived data regenerated by the Python compilers per pinned
dataset version; memory-mapped or lazily paged so cold start pays nothing
until first lookup; each index carries dataset version + hash and is
discarded/rebuilt if they mismatch.

| Index | Structure | Serves |
|---|---|---|
| Prefix/trie | Compact double-array trie over headwords + variants, terminal nodes carry row ids | Completion, exact/prefix (first results, always) |
| Full-text | SQLite FTS5 over definitions/glosses (per lane — silo FTS is a separate table in the silo file) | Meaning/keyword search |
| Phoneme-key | Hash buckets keyed by rhyme tail (last primary-stressed vowel → end) and by full pronunciation; stress-pattern key | Rhyme search (perfect/slant/multi), sound-alike, stress-pattern filter |
| Fuzzy | Deletion-neighborhood (SymSpell-class, original implementation) or BK-tree over headwords; transposition handled explicitly | "recieve" → *receive*; missing/extra letters |
| Semantic | OEWN synset adjacency (synonym/antonym/related) as compact CSR arrays | Meaning search, Word Lab |
| Facet | Bitmaps per strata/register/era/variety/syllable-count band | Pattern search filters (starts/ends/contains + facets) |

C++ owns query execution behind contract v5 `dictionarySearch`; TS owns the
sheet/panel (bottom-sheet phone, side panel large/foldable/tablet,
keyboard-aware, ≥44px targets — 48dp floor per plan §5.5.1 — virtualized
results, no layout shift under the thumb). Kotlin owns artifact storage and
hands C++ mapped bytes/paths once, lazily, per dataset.

### 6.2 Query planning and ranking

1. Exact + prefix results first (trie, sub-millisecond class), rendered
   immediately; fuzzy/phonetic/meaning results stream in behind them within
   the same 50 ms envelope or are cut — never blocking the prefix results.
2. Ranking: frequency × register match × variety-profile match × recency
   (writer's recent/favorite/document words), exact/prefix before fuzzy.
   Frequency data is labeled by source/date/register (§5.1); ranking is a
   finding aid, never a quality score, and register/variety match follows
   the writer's chosen profile — no variety is ranked "correct."
3. Rhyme mode reuses the analysis engine's tail/slant semantics and
   strictness slider (plan §2.3); identical repeated word is a neutral chip,
   not a rhyme; eye-rhymes are listed as "looks like a rhyme, isn't."
4. OOV honesty: unknown word ⇒ nearest spellings, sound-alikes, "add as your
   word" (user-local entry) — never a dead end, never a fake definition,
   never a guessed pronunciation presented as attested (estimated is labeled
   estimated).
5. Cancellation: each keystroke supersedes the prior query (generation
   counter); stale results never render. Query runs off the UI thread;
   typing is never blocked (§10).

### 6.3 Measurement

Fixed query set (prefix/fuzzy/phonetic/rhyme/meaning/pattern, incl. slang,
dialect forms, heteronyms, eye-rhymes) run against shipped indexes in CI on
host (relative regression) and on-device when Jane's verdict allows
(absolute budget). p50/p95/max reported per checkpoint; index size and
first-lookup latency (lazy-load cost) reported beside them. No size limit
does not waive the latency budget: a bigger index that misses 50 ms is cut
or restructured, not shipped slow.

---

## 7. Overnight sequencing: 8 lanes to 05:00 EST

### 7.1 Shape of the night

One coordinator + 8 lanes, disjoint file ownership, verified checkpoints,
pushes queued for Jane's approval (standing rule: coordinator integrates,
builds, commits locally, reports ready; Jane approves pushes — if absent,
keep building and queue). The night is scoped as **M10 complete + M11a**
(rhyme color-coding + Word Lab depth, Jane's headline ask) with M11b/M12
foundations only where they are free byproducts of M10 plumbing. Rationale:
plan §8 priority order puts M10 device truth/data safety first
(non-negotiable) and M11a second; an overnight session that spreads across
M10–M15 would repeat the breadth-over-depth failure the plan explicitly
rejects (§0). Later milestones get their own sessions sized per plan §6
(M11 1–2, M12 1–2, M13 1, M14 1, M15 1 + Jane gates).

Assumed start ~22:30 EST (plan delivered ~22:15–22:28). Checkpoints:
**00:30, 02:00, 03:30, 05:00 EST**. Each checkpoint = integrate → full test
suites → APK build + verify-apk → local commit → checkpoint report (what
landed, test counts actually run, perf numbers, cut-line state, queued push).
Feature freeze 30 minutes before each checkpoint; lanes hand off lane notes,
not half-written shared files. If a checkpoint cannot verify, it slips as a
*report* ("not verified, reason, next step") — never as a claimed success.

### 7.2 The 8 lanes (disjoint ownership)

Ownership extends the CONTRACT.md lane pattern. Shared screens
(`CanvasScreen.tsx` decomposition targets, `App.tsx`), `src/contract.ts`,
`docs/CONTRACT.md`, `STATE.md`, version bumps, and builds are
coordinator-only. Lanes never edit each other's files; cross-lane needs go
through the coordinator or the frozen contract.

| Lane | Charter (tonight) | Owns (exclusive) |
|---|---|---|
| **A. Native/storage** | M10 storage unification: §2.3 tables, localStorage/IndexedDB migration (§3.3), backup coverage, dataset registry, haptics plumbing | `native/kotlin/**`, `android/app/src/main/java/**` (identical copies), `src/native/bridge.ts`, AndroidManifest if needed |
| **B. Editor/model** | Body schema v4 (lists/checklists/blockquote/marks), CanvasScreen decomposition (editor half), caret/camera tracking fix (§9.5), typing-freeze guarantees | `src/editor/**` |
| **C. C++ analysis** | Analysis v3 rhyme families/chains/density (§2), dictionary index query engine (§6), scansion primitives for M13 | `native/cpp/**` except `native/cpp/tests/**` |
| **D. Datasets/Python** | Compilers + provenance + license lanes (§5), index builders, golden vectors, reference analyzers, license/bias scan tooling | `reference/**`, dataset artifacts + attribution fragments |
| **E. Song/rhyme UI** | Rhyme legend/scheme chip/heatmap gutter/slant slider, Word Lab depth UI, dictionary sheet (§6.1), genre picker | `src/wordlab/**`, rhyme/dictionary components (new files), `src/components/FlowView.tsx` |
| **F. Canvas/IA/design** | Panel information architecture (grouped tool dock), reach/targets audit fixes, motion tokens + FLIP card→canvas, resumption/next-move, flow queue | `src/design/**`, `src/components/**` except FlowView, `src/icons.tsx`, screens except coordinator-wired shells |
| **G. Export/import** | DOCX import, Unicode PDF (font decision-gated, §8), colored sheet PNG/PDF export, bundle round-trip | `src/export/**`, `tests/export*.test.ts` |
| **H. QA/docs/release-prep** | Test suites + fixtures (migration fixtures first), perf harness, contrast audit, docs (README/ARCHITECTURE/CONTEXT/CHANGELOG/LICENSES), verify-apk | `tests/**` except export tests, `native/cpp/tests/**`, docs except CONTRACT/STATE, `scripts/verify-apk.sh` |

Coordinator: contract v4/v5 freeze before lanes start, integration at each
checkpoint, shared-screen wiring, builds, STATE, commits, push queue,
Jane-gate list. Genre-pack architecture (data model + picker + defaults
plumbing) is coordinator-contract (schema §2.5) + Lane E (picker) + Lane F
(defaults surfacing); genre *content* lands M11–M13 sessions.

### 7.3 Timeline

**22:30–00:00 — Foundations (no feature sprawl).**
Coordinator freezes contract v4 (M10) + v5 analysis/dictionary shapes
(M11a) and publishes lane briefs with cut lines (§8). Lane H commits 1.2.1
migration fixtures (§3.2 rule 7) before Lane A writes migration code.
Lane D pins dataset sources (versions + hashes) and proves one compiler
end-to-end (CMUdict recompile + provenance + index emit) before parallelizing
compilers. Lane C proves analysis v3 family assignment on Python-authored
golden cases. Lane B lands body-schema v4 behind additive parsing (old
bodies open identically — test). Lane F motion tokens + target/reach audit
(no visual redesign tonight; design lock is Jane's on-device call).
*Exit criteria for the block:* fixtures exist, contract frozen, one dataset
compiles with provenance, old documents open in new code.

**00:30 checkpoint — M10 data-safety core verified.**
Storage unification + migration + backup round-trip on fixtures; bridge CRUD
for §2.3 stores; private-doc behavior per store stated and tested; DOCX
import (Lane G) if it does not endanger the checkpoint, else cut to 02:00
(§8). Full suites + APK + verify-apk. Report includes migration report
sample (rows moved, degradations counted) and private-leak audit result.
*This checkpoint is the night's non-negotiable:* if it fails, later blocks
shrink to fixing it; rhyme work does not cannibalize data safety.

**00:30–01:30 — Rhyme engine + dictionary index.**
Lane C analysis v3 complete against golden suite (perfect/slant/multi/
internal/overlapping/dead-ending); Lane D indexes for shipped datasets +
query-set perf harness; Lane E legend/chip/heatmap/slider against contract
fixtures (mock-free: real analysis results from golden cases); Lane B
caret-tracking + typing-freeze tests (§9.5); Lane A dataset lazy-load +
`DATASET_MISSING` degraded mode; Lane G colored-sheet export.
**02:00 checkpoint — M11a engine verified off-device.** Grayscale scheme
reconstruction test, numeric contrast audit both themes, dictionary p95
reported, typing-freeze test green. APK + suites + report.

**02:00–03:00 — Integration hardening.**
Coordinator wires Lane E/F surfaces into shared screens; Lane H full
regression + migration-from-each-fixture + downgrade-reader test; Lane A
kill-reopen/resumption verification (host-simulated where device truth is
Jane's); Lane D license scan + attribution match; perf pass against §10
budgets (100k-word typing, cold start, rhyme query). Cut-line review at
03:00: anything not verifiable by 03:30 is cut cleanly, not half-landed.
**03:30 checkpoint — Integrated candidate.** Everything in the APK is
tested; known limitations written down; Jane test script updated
(TEST-NOTES successor) covering device truth items only Jane can verify.

**03:30–04:30 — Fix-only window.** No new features. Defects from 03:30
verification, docs (STATE/CHANGELOG/LICENSES/CONTEXT), lane notes, R8
unsigned smoke re-run, final perf/license/bias reports. If the fix queue is
empty, lanes pull from the *pre-approved* stretch list only (§8.3) — never
invent scope at 4 a.m.
**05:00 checkpoint — Final report + queued push.** APK + sha256 + verify-apk
result, test counts actually run, perf numbers vs budgets, migration/
license/bias audit results, cut items with reasons, Jane gates (§11),
honest statement of what is *not* device-verified. Session ends; nothing
pushes without Jane.

### 7.4 Integration order (within every checkpoint)

1. Lane H fixtures/tests for the checkpoint's contract version.
2. Lane D datasets + indexes (artifacts versioned; code must tolerate
   absence).
3. Lane C analysis against golden vectors (Python parity first).
4. Lane A native/bridge (identical Kotlin copies verified by diff).
5. Lane B editor/model.
6. Lanes E/F/G surfaces (new files first, shared-screen wiring last,
   coordinator only).
7. Full suites → tsc → vite build → Gradle assembleDebug → verify-apk →
   (03:30/05:00) R8 unsigned smoke.
8. Docs + STATE + local commit + checkpoint report + push queue.

A failure at any step stops integration at that step; later steps do not
paper over it. Lanes keep working on the *next* block only if their work
does not depend on the failed step.

### 7.5 Subsequent sessions (M11b–M15 sequencing)

Same 8-lane shape, re-chartered per milestone; contract version frozen at
session start (§4); migration fixtures extended, never replaced.

- **M11b (scene/voice/letter + music genre packs + Booth):** Lane B section
  attrs/marks, Lane E scene/voice UI + Booth, Lane D music-theory datasets
  (M-L3/M-L5/M-L7/M-L8/M-L9 tables, original explanations), Lane C
  progression/PLR/flow analyzers, Lane F arc lane, Lane A take pinning
  storage, Lane G take-sheet export, Lane H bias/golden suites. Split from
  M11a per plan §6 risk note; do not re-merge to "save a session."
- **M12 (story engine):** hierarchy + grid/timeline + codex + FDX +
  pagination. Longest pole is tree migration — fixtures first, one full
  block before UI. Fountain golden-vector parser suite gates FDX work.
- **M13 (poem/journal/general + knowledge v2):** cheapest specialist wins
  first (poem forms from M11 machinery, journal stream), then Harper
  evaluation (measure size/perf on mid-range Android; fallback original
  rule subset — decision recorded either way), style lens, reports.
- **M14 (tools/plugins/identity/a11y):** first-party tool modules on the
  declarative shapes, plugin v1 only if sandbox escape tests pass,
  accessibility finish (TalkBack letters-not-colors, 200% font, foldable/
  tablet split, reduced-motion audit), identity finish.
- **M15 (release/ecosystem):** Jane gates dominate (keystore secure entry,
  price/distribution, privacy URL, cloud registration, name/trademark
  check, repo-private confirmation). Engineering prepares; Jane decides;
  nothing publishes on engineering's say-so.

---

## 8. Cut lines by priority

Cuts come from the bottom of this list upward; a cut item is removed
cleanly (code, UI entry points, docs claims) or left behind a default-off
flag with no user-visible promise — never half-present. Priority follows
plan §8, refined for tonight.

### 8.1 Never cut (checkpoint-blocking)

1. M10 data safety: storage unification, private-doc correctness, backup
   round-trip, migration fixtures + downgrade safety.
2. Old documents open identically; kill-reopen autosave; caret stays in
   frame with keyboard open (camera tracking, §9.5).
3. License/provenance integrity: no Tier C/study-only material in the APK,
   attribution matches, silo droppable.
4. Bias invariants: every flag names its lens/tradition; disabling a lens
   removes its flags; dialect/code-switch fixtures produce no error flags.
5. Typing never blocked; no animation/recolor while typing; reduced-motion
   parity for anything shipped tonight.

### 8.2 Cut in this order (first cut first)

1. Unicode PDF embedded font (Jane decision pending — ship WinAnsi-honest
   PDF with the limitation stated, or cut PDF changes entirely; never ship
   "?"-for-CJK silently). DOCX import cuts before data safety does (plan
   M10 risk note).
2. Colored sheet PNG/PDF export (rhyme colors in-app are the headline;
   export is a follow-on).
3. Dictionary meaning/pattern modes (prefix/fuzzy/phonetic/rhyme are the
   core; meaning via OEWN ships when its index meets budget).
4. Heatmap gutter (scheme letters + patterns carry the scheme alone;
   heatmap is enhancement).
5. Genre-pack content beyond architecture + picker plumbing (content is
   M11–M13 by plan).
6. FLIP/shared-element transitions (instant swap under reduced motion is
   the fallback; make it the default if FLIP endangers the checkpoint).
7. Word Lab collect basket / phrase rhymes (similarity slider + manual
   link/unlink rank higher: they fix correctness, basket is convenience).
8. M11a itself, back to M10-only night — with the report saying so plainly.
   A verified M10 beats an unverified M10+M11a every time.

### 8.3 Stretch (only in an empty fix window, pre-approved)

Slang PD core v1 dataset compile; freestyle prompt deck (original prompts);
rhyme ribbon library fingerprint; additional golden-vector coverage. No
stretch item may introduce a new schema, contract field, or dependency.

### 8.4 Standing deferrals (not tonight, by plan)

Images/footnotes in the document model; collaboration/co-writing; AI
generation/autocomplete/summaries; DAW features; plugin marketplace/
accounts/themes store; subscriptions/ads/caps; full notation engraving;
handwriting recognition (opt-in decision M14); desktop companion (study
only, M15, Jane-approved).

---

## 9. Test strategy

Principle: every claim in a checkpoint report names the test that proves it
and the count actually run. Host tests prove host-true numbers; device truth
is Jane's verdict and is never claimed from host results. Suites grow every
milestone; a shrinking suite is a defect. Baseline to beat: vitest
1195/1195, C++ 97/97, Python reference 22/22, verify-apk 8/8 (1.2.0, STATE).

### 9.1 Vitest (TypeScript)

Editor/model (body-schema additive parsing, bodyText derivation golden
fixtures, hierarchy invariants + cycle rejection, restructure-in-any-view),
bridge fallback parity (localStorage fallback semantics identical to native,
including validation rejections and `PRIVATE_LOCKED`), genre/lens data
validation, export/import round-trips (TXT/MD/JSON exactness, DOCX import
chapters, FDX round-trip M12, Fountain golden suite), crypto (wrong
passphrase clean error, no plaintext fallback, make-private/remove-privacy
migrations), UI logic (typing-freeze: no recolor/motion <700 ms after
keystroke with injected events; flow queue: zero non-writer-initiated UI
during a typing burst; resumption state restore; target-size/contrast token
audits; no loss-framed or graded copy — string audit; motion tokens only —
no hard-coded durations outside the token file, lint-enforced).

### 9.2 C++ host tests

Golden-vector parity with Python for every analyzer (rhyme families/chains,
scansion, PLR involutions + Tonnetz adjacency, guide-tone motion, species
counterpoint legal/illegal per species, groove grids incl. swing/clave/tala,
flow pocket/subdivision/slant cross-bar chains, scheme recognition incl.
sonnet variants/ghazal radif-qafia/villanelle refrains/sestina rotation,
figure detection positives + near-miss negatives). Dictionary index query
correctness + p95 harness (§6.3). Determinism: same input + dataset version
⇒ byte-identical output across runs. Bad-data robustness: absent/corrupt
dataset ⇒ degraded flag, never crash (generalized dictionaryLoaded rule).

### 9.3 Python reference + dataset tests

Reference analyzers authored first; golden vectors generated here and
enforced in C++/TS. Compiler tests: pinned-source hash check, deterministic
output, lane-separation check, per-field provenance completeness (100% of
shipped fields carry provenance — build fails otherwise), slang
attestation/tag gate, golden word set field-by-field (heteronyms,
eye-rhymes, multisyllabic tails, dialect forms, tagged slang, recent
coinages, source-disagreement words — any dataset update changing a golden
field fails until a human reviews the diff), conflict count reported per
release.

### 9.4 Contract tests

Schema validation both directions (TS types vs CONTRACT.md shapes; Kotlin
validation mirrored), additive-compatibility fixtures (v3 payloads accepted
by v4+ code; v4 payloads degrade visibly in a simulated v3 reader), error
code coverage, bounds enforcement (title/text/metadata limits), analysis
`datasetVersions` present and accurate. Contract changes without contract
tests do not integrate.

### 9.5 Camera-tracking acceptance (caret visibility)

Jane's 1.2.0 bug is the acceptance test (plan §5.5.1): **typing at document
end with keyboard open keeps the caret line in frame.** Host side: simulated
visualViewport/keyboard-height sequences (open, resize, rotate, split/
floating/one-handed IME shapes) asserting caret-line rect stays within the
visible region above the keyboard, at all 9 viewports and 200% font scale;
scroll-into-view must be transform/scroll only, never layout thrash, and
must not fight the writer's manual scroll (only auto-follow when caret was
in frame before the keystroke). Device side: Jane's script item — open a
long document, tap at end, type with keyboard up, rotate, switch IME mode;
pass = caret line never hidden behind keyboard, no jumpiness. Booth/
performance linear scroll and Reader mode get the same treatment (current +
next bar legible, wake-lock only in performance mode). A host pass without
Jane's device pass is reported as exactly that.

### 9.6 Bias acceptance tests

From plan §4.7, as automated suites, not sentiments: no lens default-on for
a workspace it does not belong to; every flag names its tradition; disabling
a lens removes its flags entirely; dialect/code-switch fixtures (AAVE aspect
forms, Scots, Hiberno-English, Indian/Singapore/Nigerian English, bilingual
lines) produce no "error" flags; identical text under two lenses yields two
labeled descriptions, not a winner; the same voice-leading motion is
flagged under species counterpoint and unflagged under rock/gospel lens;
free verse does not false-flag under form guides; slant rhyme is never
rendered as an error; defaults audit (neutral, visible, changeable) per
workspace/genre pack; copy audit (no "correct/advanced/level" value language
about a writer's genre; no loss-framed motivation copy).

### 9.7 License acceptance tests

Automated scan of APK contents + dataset artifacts against the study-only
register (§5.1): no CC BY-SA/NC/GPL/LGPL text or code outside the silo file;
silo attribution present and entry links intact; app functional with silo
removed (test build without silo artifact); `LICENSES.md` + in-app notices
match generated attribution fragments byte-for-byte; verification-log review
(any shipped gloss traceable to a copyrighted definition fails the release);
dependency license audit on every Tier B adoption (license, maintenance,
adapter boundary recorded). Manual register review at each milestone —
automation catches presence, humans catch provenance lies (e.g. a "MIT"
slang list copied from Urban Dictionary).

### 9.8 Migration, privacy, and release tests

Fixture databases/bundles from 1.2.1 and each checkpoint migrate forward
with content checksums intact; simulated old reader opens new data without
loss (§3.2 rule 5); kill-mid-migration resume; private fixtures prove no
plaintext in SQLite, localStorage, backup bundle, search index, stats, or
compile output while locked; network audit (no private text leaves device;
writing path makes zero network calls); backup round-trip restores full
library incl. audio/entities/snapshots/clips on fresh install; R8 unsigned
smoke each final checkpoint; verify-apk (signature, zipalign, badging,
permissions — mic/internet justified or absent); 9-viewport layout suite at
200% font scale; TalkBack scheme reconstruction (letters, never colors) and
grayscale reconstruction; reduced-motion parity table complete.

---

## 10. Performance budgets (build gates)

Measured, reported per checkpoint, budget failure = build failure or cut
(§8). Reference device class: mid-range Android; Note10+ is Jane's device
and a data point, not the only target. Host numbers are regression signals;
absolute budgets are device numbers and are labeled as such until Jane's
verdict provides them.

| Budget | Target | Source |
|---|---|---|
| Cold start to editable (exact prior position) | < 2 s | Plan §5.5.2, ARCHITECTURE |
| Open → writing (continue path) | ≤ 2 taps | Plan §5.5.2 |
| Top tasks from canvas | ≤ 3 taps, listed per workspace | Plan §5.5.2 |
| Typing path | Analysis/autosave never block; 100k-word doc keystroke ~5 ms class (1.2.0 hardening held) | Plan M10, STATE |
| Analysis debounce | 700–900 ms idle or line commit; no recolor <700 ms after keystroke | Plan §2.6 |
| Rhyme query after dictionary load | < 100 ms | ARCHITECTURE |
| Dictionary keystroke→results | **p95 < 50 ms**, offline, fixed query set | Plan §4.15 |
| Capture-to-saved (scratchpad) | ≤ 2 taps, ≤ 300 ms, cursor unchanged | Plan §5.5.2 |
| Animation | Transform/opacity only; frame p95 within 16.7/11.1/8.3 ms at 60/90/120 Hz (simulated 120 Hz on host); durations from tokens (50–200 ms state, 250–400 entering, 450–600 large); feedback begins <100 ms | Plan §5.5.3 |
| Booth BPM drift | ≤ 1 frame over 16 bars at 90 BPM (host test) | Plan M11 |
| Memory | Dataset lazy-load; first-lookup cost reported; thesaurus-class heap discipline (1.2.0: 106→47 MB, WordNet OOM fixed) — no regression | STATE |
| Layout | CLS ≤ 0.1; skeletons only for genuine >300 ms loads with exact geometry; nothing shown <100 ms | Plan §5.5.3 |
| Contrast | Text ≥4.5:1 (7:1 AAA target body), meaningful non-text ≥3:1, numeric per slot both themes, no rounding up | Plan §2.6, §5.5.1 |
| Targets | ≥48×48dp, ≥8dp separation (56dp large-target mode); zero sub-floor targets in audit | Plan §5.5.1 |

No APK size limit stands; budgets above are the counterweight. A dataset or
index that cannot meet its latency/memory budget is restructured or cut —
size is free, slowness is not.

---

## 11. Risks

| # | Risk | Impact / mitigation |
|---|---|---|
| R1 | **Device findings eat M10** (install/upgrade, keyboard/back, mic, share sheet, panel fit, jank — nothing device-verified yet) | That is the point of M10 (plan §6). Cut DOCX/font, never data safety. Jane's TEST-NOTES script is the P0 list; overnight work assumes his verdict may reorder the next session. |
| R2 | **Migration data loss** (localStorage/IndexedDB → SQLite, tree hierarchy M12) | Fixtures first, journaled/idempotent steps, verify-before-delete, downgrade-reader test, checksums. Any doubt ⇒ keep originals and report; never delete to succeed. |
| R3 | **Private-doc leak via new store/index/backup** | Privacy behavior stated per store, locked-state tests, network audit, checkpoint-blocking defect class (§1). |
| R4 | **License contamination** (SA merged into core, GPL wrapper, scraped slang, NC trap, modern translation of PD work, FrameNet verification gap) | Physical lane separation, scan + manual register review, droppable-silo test, verify-before-ship list (§5.1). Unverifiable ⇒ does not enter. |
| R5 | **Copyrighted expression via verification** (gloss paraphrased from a dictionary definition) | Clean-room workflow (§4.17): facts logged, gloss written from fact, second-pass independence check, log review gates release. |
| R6 | **Bias by default** (one school/genre/dialect silently privileged; Jane's style as center of gravity) | Lens architecture, neutral visible defaults, bias suite (§9.6), copy audit. §1 of the plan is one writer profile among many. |
| R7 | **Rhyme family churn / dense-verse unreadability** | Stability rule (first-appearance slots, recycle after ≥8 lines absent, cap 7 families, dominant pinned to slot A), tail-only highlighting, density guardrail (>60% highlighted steps internal down), slant as intensity not hue. |
| R8 | **Syllable-boundary confidence** for slant underlining; scansion fallibility | Fallback whole-syllable underline; confidence + manual override always; estimated labeled estimated. |
| R9 | **Dictionary latency/memory on mid-range Android** (tens of MB core, silo filtered from GB dump) | Build-time indexes, lazy/mapped load, p95 gate, cut meaning/pattern modes before core modes (§8.2). |
| R10 | **Harper size/perf** (M13 grammar) | Measure first; fallback original rule subset; LanguageTool stays user-server-only (LGPL). |
| R11 | **Panel sprawl returns** as workspaces deepen; CanvasScreen (5,313 lines) decomposition regresses behavior | Tool-dock discipline from M10, ≤4 competing elements budget, decomposition behind characterization tests, coordinator-only shared-screen wiring. |
| R12 | **Plugin scope creep / sandbox escape** (M14) | Declarative-only fence, permission/license disclosure, escape tests gate v1; design-only is an acceptable M14 outcome. |
| R13 | **FDX edge cases / pagination mismatch** (M12) | Observed-structure implementation, round-trip fixtures, PDF page count = preview ±0 on fixtures, no compatibility overclaim. |
| R14 | **Build environment** (egress proxy CA rotation breaking Google-hosted artifacts; Gradle daemon/IPv6 quirks — AGENTS.md) | Known fix documented; checkpoint reports distinguish environment failure from code failure; truststore refresh is a coordinator task, not a lane blocker discovered at 04:30. |
| R15 | **Name/trademark proximity** ("Versepad" browser tool exists) | Check before public launch (M15 gate); no branding lock-in before the check. |
| R16 | **Overnight scope creep** (breadth over depth, half-landed features at 05:00) | Frozen contract, cut lines (§8), fix-only final window, stretch list pre-approved, honest partial reporting. |
| R17 | **Jane gates block release** (keystore, price, privacy URL, cloud registration, repo-private, font decision, plugin decision) | Gates listed every checkpoint (§12); engineering prepares everything preparable; M15 can jump the queue when gates clear (plan §8). |

---

## 12. Acceptance and Jane gates

A milestone is done when: its plan §6 acceptance items pass with named
tests; suites are green and grown; perf budgets (§10) are met or the miss
is cut/reported; migration/license/bias/privacy audits pass; docs
(STATE/CHANGELOG/LICENSES/CONTEXT) are updated; the checkpoint report states
plainly what is not device-verified. Incomplete functionality is never
marked finished.

Decisions only Jane makes (plan §9, carried into every checkpoint report
until answered): approve/reorder M10–M15 and session sizing; embedded
open-licensed font for Unicode PDF; document-model depth confirmation;
plugin API v1 vs defer; price + distribution + privacy URL; cloud
registration timing and Firebase Blaze (default no); release keystore via
secure entry; repo-private confirmation and name-proximity check. Pushes
queue for his approval at every checkpoint; the overnight session ends at
05:00 EST with a report, not a publication.

*Lane D deliverable ends. Companion lanes own their areas; this document
owns schemas, contract versioning, dataset lanes, dictionary architecture,
sequencing, cut lines, test strategy, budgets, and risks.*
