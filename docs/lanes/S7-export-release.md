# S7 — Export formats + release prep (M8/M9), 2026-12-28

## Scope after Jane's rebalance

Priority: DOCX/PDF core generators + release config. EPUB shipped as
core-only in phase 1; phase 2 (same day) added the trimmed export
polish below. **Cut / slipped to a later checkpoint:**

- EPUB polish: cover image, embedded fonts, images.
  (Per-section XHTML files + nav entries shipped in phase 2.)
- Store-listing polish: full description, screenshots, feature
  graphic (only a stub is in `docs/RELEASE.md`).
- DOCX: images, tables, lists, footnotes, headers/footers, tracked
  changes, style theming.
- PDF: embedded fonts / full Unicode (see limits), images, links,
  PDF outline/bookmarks, compression of content streams.
  (Table-of-contents page shipped in phase 2.)
- No release keystore or passwords created — Jane's secure-entry step
  (M9 is prep only).

## What was built (original code, zero new dependencies)

All generators take `ExportDocumentInput`
(`{title, bodyJson, bodyText, id?, updatedAt?, docType?}` — a stored
`VersoDocument` satisfies it) and return `Uint8Array`, plus a `*File()`
helper returning `{bytes, mimeType, filename}` for share/save wiring.
Parsing mirrors `src/export/index.ts` semantics: sectioned bodyJson
(v2 and v3 kinds incl. chapter/scene/stanza/act/part) read directly,
M0 blocks wrap in one verse section, corrupt bodyJson falls back to
bodyText. Bold/italic and heading levels are preserved in all three
formats; section labels become headings. Output is deterministic for a
given input (pinned ZIP timestamps, dates from `updatedAt`).

- `src/export/docx.ts` — hand-rolled stored-method ZIP writer with
  CRC-32 + WordprocessingML parts (`[Content_Types].xml`, rels,
  `word/document.xml`, `word/styles.xml`, `docProps/core.xml`). Also
  owns the shared export model/ZIP/XML helpers used by pdf.ts and
  epub.ts, because S7 owns exactly these three files and must not add
  a fourth shared module or edit `index.ts`. UI should call
  `docxFile(doc)` / `generateDocx(doc)`, `DOCX_MIME`.
  Phase 2: section labels use distinct styles based on Heading1
  (outline level 0, keep-with-next) — `VersoSection` (small caps,
  letter-spaced) for verse/hook/scene/…, `VersoSectionMajor`
  (larger, centered) for chapter/act/part — so every section label
  can be restyled in Word in one place. Optional
  `DocxExportOptions.sectionPageBreaks` puts `<w:pageBreakBefore/>`
  on every section heading after the first (chapter-per-page);
  default off, songs flow.
- `src/export/pdf.ts` — hand-rolled PDF 1.4: catalog/pages, standard
  Type 1 Helvetica family (regular/bold/oblique/bold-oblique, no
  embedding), word wrap with per-character width weights, pagination
  with heading keep-with-next, page-number footer, info dictionary,
  byte-exact xref. US Letter, 1-inch margins.
  `pdfFile(doc)` / `generatePdf(doc)`, `PDF_MIME`.
  Phase 2: multi-section documents (≥2 sections) get a
  table-of-contents page — "Contents" plus one dot-leader entry per
  section citing its real page number (two-pass layout; cited numbers
  match the printed footer numbers, TOC page included).
  `PdfExportOptions.tableOfContents: false` omits it; single-section
  documents never get one.
- `src/export/epub.ts` — EPUB 3: `mimetype` first and stored
  (spec rule), container.xml, OPF (identifier from document UUID when
  valid), nav document, original CSS. `epubFile(doc)` /
  `generateEpub(doc)`, `EPUB_MIME`.
  Phase 2: per-section content files — `OEBPS/title.xhtml` (title
  page) plus `OEBPS/section-001.xhtml`, `section-002.xhtml`, … (one
  per section, zero-padded); manifest and spine list title then
  sections in reading order, and each nav entry links to its section
  file + fragment (`section-002.xhtml#section-2`). Replaces phase 1's
  single `document.xhtml` (nothing was wired to it yet).

Coordinator wiring note: nothing here is hooked into screens/bridge
(S7 must not edit them). Binary share/save needs a bridge path that
carries bytes (existing `shareText` is text-only) — coordinator to
decide (e.g. base64 over the bridge or a native file-write plugin
method) at integration.

## Release prep

- `android/app/build.gradle` (release config only): R8
  `minifyEnabled` + `shrinkResources`, `debuggable false`; signing
  config created **only** when all four credentials are present in
  `android/keystore.properties` (gitignored) or
  `VERSOPAD_RELEASE_*` environment variables; otherwise the release
  build is unsigned and the log says so. No credentials invented,
  none logged.
- `android/app/proguard-rules.pro`: Capacitor plugin/bridge keep
  rules (`@CapacitorPlugin`, `@PluginMethod`, JSObject/JSArray),
  `@JavascriptInterface`, Kotlin/AndroidX attributes, JNI native
  methods, line-number preservation for deobfuscation.
- `docs/RELEASE.md`: signing steps for Jane, R8/mapping notes,
  pre-release checklist, build commands, privacy/data-safety notes,
  listing stub.

## Verification

- `tests/export-formats.test.ts`: 21 tests (16 phase 1 + 5 phase 2) —
  CRC-32 check value,
  stored-ZIP re-parse (entry order, method, CRCs, central directory),
  DOCX parts/content/escaping, PDF header + byte-exact xref offsets +
  content/fonts + escaping/WinAnsi mapping + pagination + wrapping,
  EPUB mimetype-first rule + container/OPF/nav/content, determinism,
  mime/filename, corrupt-bodyJson fallback, empty document. Phase 2
  adds: DOCX section styles + page-break option (on/off/single-section,
  `docxFile` forwarding), PDF TOC presence/absence/disable + cited
  page numbers (all-on-one-page and section-pages-in cases), EPUB
  per-section files/nav/spine/title page + 12-section padding.
  Result: 21/21 pass; together with existing `tests/export.test.ts`,
  44/44 pass. Full `tsc --noEmit` clean at phase 2.
- External validation of generated samples (in /tmp, not committed):
  Python `zipfile.testzip()` clean for DOCX/EPUB, all XML/XHTML/OPF
  parts well-formed, EPUB first entry `mimetype`/stored/exact bytes;
  `pdfinfo` reads metadata, `pdftotext` extracts title/sections/
  lyrics in order. Phase 2 sample (long chapter + verse + chapter):
  DOCX with page breaks has exactly 2 `pageBreakBefore`, EPUB lists
  title + 3 section files, PDF TOC cites pages 2/3/4 of 4 and
  `pdftotext` shows the Contents page first.
- Typecheck: phase 1 full `tsc --noEmit` reported an error in another
  stream's file (`src/audio/takes.ts`, S2) — not S7 files. At phase 2
  the full typecheck is clean.
- Gradle config syntax: **not verified by a Gradle run** — the shared
  Gradle cache was locked by another process (coordinator build) when
  attempted (`:app:help --offline` timed out on the journal-cache
  lock). Coordinator's checkpoint build is the verification. The DSL
  used is standard (conditional `signingConfigs`/`signingConfig`);
  version-sensitive signing-scheme flags were deliberately omitted.

## Known limits

- PDF text is WinAnsi: curly quotes/dashes/ellipsis/bullet/€/™ and
  Latin-1 map correctly; other scripts and emoji become `?`. Fixing
  this needs an embedded font + ToUnicode CMap (cut this checkpoint).
- PDF line wrapping uses estimated Helvetica character widths; a line
  can run a few points long/short. Cosmetic only.
- DOCX/EPUB use stored (uncompressed) ZIP entries: files are larger
  than deflated equivalents but valid everywhere; documents are text,
  so size is modest. No ZIP64 (4 GiB limit, throws loudly).
- EPUB: no cover/images/embedded fonts (per-section files shipped).
- Release build is unsigned until Jane provides the keystore;
  minified build still needs an on-device smoke test (reflection-based
  plugin loading) before any release.
