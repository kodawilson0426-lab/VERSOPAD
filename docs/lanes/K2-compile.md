# K2 — Manuscript compile export

Date: 2026-12-28 (wave 4, after 1.0.0). Files owned/changed:
`src/export/compile.ts` (new), `src/export/docx.ts`, `src/export/pdf.ts`,
`src/export/epub.ts`, `src/components/importExport.ts`,
`tests/export.test.ts`, `tests/export-formats.test.ts`, this note.
No version bump, no commit/push (coordinator's call). All generator
changes are additive options; default output is unchanged (G6 suite
passes untouched, standard PDFs keep Helvetica-only font objects).

## What compile is

`src/export/compile.ts`: `compileDocuments(docs, format, options)`,
`compileManuscript`, `compileSongbook`, `compileScreenplayPdf`,
`planCompile` (order/contents/breaks preview, no bytes), and
`compileSurfaceForDocType` for the export sheet. Options: `mode`,
`title`, `author`, `subtitle`, `titlePage` (default on),
`tableOfContents` (default on), `pageBreaks` (default on).
Filenames gain a mode suffix (`Title-manuscript.docx`,
`Songbook-songbook.pdf`, `Title-screenplay.pdf`). Chapter/song order is
exactly caller order, sections keep document order — reordering is the
UI's job, never guessed.

- **Manuscript (novel)** — title page (title/subtitle/author), contents
  listing chapter/act/part sections only (preface/notes keep their
  place in the body, not the contents; a doc with no major sections
  lists every section), page break before every chapter/act/part in
  DOCX (`w:pageBreakBefore`), PDF (real pagination; contents cites
  footer-matching page numbers accounting for title+contents pages),
  and EPUB (contents page in the spine after the title page,
  `epub:type="chapter"/"part"` + CSS `break-before: page`; nav lists
  the same entries). Multi-document: a document with major sections
  contributes them in place; a chapterless document becomes one chapter
  named by its title with section labels demoted to headings.
  DOCX contents entries hyperlink to bookmarks on chapter headings; no
  page numbers in DOCX/EPUB contents (static list never goes stale;
  heading styles let Word insert a field TOC). PDF contents has real
  page numbers (two-pass layout, as G6).
- **Songbook** — multiple song/poem documents; each song becomes a
  `part` (major heading, contents entry, page break) with its
  verse/hook/... sections formatted under it. Contents lists songs
  only. Default title "Songbook" for multi-song compiles.
- **Screenplay** — PDF only, one script. Courier 12pt via the existing
  PDF generator (`PdfExportOptions.layout: "screenplay"`), classified
  by the Fountain engine (`fromVersoPadDocument`), industry geometry:
  action/scene 6in column at 1.5in, dialogue 3.3in at 2.5in, cue at
  3.7in, parenthetical at 3.1in, transitions right-aligned, centered
  text centered, scene headings Courier-Bold uppercase, title page
  from Fountain title-page metadata (explicit `author` replaces the
  stored author entry). **Labelled approximation** (in code + surface
  blurb): standard Courier metrics (0.6em advance, no embedded font),
  no dual-dialogue columns, no (MORE)/(CONT'D) page-split handling,
  no scene numbers in margins. Notes/boneyard — standalone and inline
  `[[...]]` / `/*...*/` — never print. Fountain export remains the
  exact-fidelity path. DOCX/EPUB screenplay compile throws a readable
  error pointing at manuscript compile / Fountain.

## Generator options added (additive)

- DOCX: `titlePage`, `author`, `subtitle`, `tableOfContents`,
  `tocKinds`, `pageBreakBeforeKinds`; new styles VersoTitlePageTitle /
  VersoSubtitle / VersoAuthor / VersoContentsHeading / VersoTocEntry;
  author → `dc:creator`; body never starts on the title/contents page.
- PDF: same front-matter options plus `sectionPageBreaks` and
  `layout: "screenplay"`; author → info-dict `/Author` (UTF-16BE);
  explicit `tableOfContents: true` forces a contents page even for one
  chapter (undefined keeps G6's ≥2-sections auto rule); Courier font
  objects emitted only in screenplay layout.
- EPUB: `author`, `subtitle`, `tableOfContents` (visible contents page
  in spine), `tocKinds` (nav + contents), `pageBreakBeforeKinds`
  (CSS break + epub:type); author → `dc:creator`. EPUB always has a
  title page, so `titlePage: false` is a no-op there.

## Private guards (unchanged, verified, extended)

Canvas `prepareExport` flow untouched; per-format generators stay
guard-free by design (canvas passes them cleared fields whose metadata
still says private). Compile is a new entry point with no session
access, so it refuses any input with `metadata.private === true` —
every mode, every format, and one private document poisons a
multi-document compile whole ("Nothing was compiled"). Same for
`planCompile`. Regression-tested in `tests/export.test.ts` alongside
the G6 `exportDocument` guard.

## Coordinator UI wiring needed

Nothing in this lane touches screens. To surface compile:

1. Export sheet: `compileSurfaceForDocType(doc.docType)` gives mode,
   formats, `multiDocument`, and a blurb (screenplay blurb already
   labels the Courier approximation).
2. Collect title/author/subtitle + (songbook/manuscript) document
   selection and order; preview with `planCompiledExport(docs, options)`
   from `src/components/importExport.ts` (entries carry kind/label/
   sourceTitle/inContents/pageBreakBefore).
3. Build with `buildCompiledExport(docs, format, options)` (pure,
   private-refusing) and hand `{bytes, filename, mimeType}` to the
   existing binary share path used by canvas DOCX/PDF/EPUB export.
4. Private documents: do not offer compile from library/multi-select;
   route through the canvas session flow like other plaintext export.

## Tests

Targeted: `tests/export-formats.test.ts` + `tests/export.test.ts` —
**78/78 pass** (65 G6 + 13 K2), `npx tsc --noEmit` clean. K2 tests use
G6's byte-level readers (stored-ZIP + XML well-formedness, DOCX
paragraph style/text sequence, EPUB manifest/spine/nav, PDF Tj
extraction grouped by page with WinAnsi reverse-decoding, coordinate
assertions for screenplay geometry). Covered: plan order/contents/
breaks, DOCX title page + contents hyperlinks/bookmarks + break count
(+ `pageBreaks: false`), PDF title/contents/chapter pages with cited
page numbers, single-chapter contents, EPUB spine order + chapter
types/breaks, multi-doc chapter flattening, songbook order/contents/
breaks in all three formats, screenplay Courier faces/geometry/
title-page metadata/note+boneyard omission/author override, error
cases (empty, screenplay DOCX, multi-script), private refusal.

External-tool sanity (this machine): `unzip -t` clean for manuscript
DOCX/EPUB; Python `zipfile` + ElementTree parse every XML part;
`pdfinfo` shows exact title/author and 4 pages (title/contents/2
chapters); `pdftotext -layout` shows contents citing pages 3–4 and
screenplay cue/dialogue/transition columns in place; LibreOffice
headless converts the manuscript DOCX to a 4-page PDF (title, contents,
chapter-per-page breaks hold).

## Residual risks / follow-ups

- PDF Unicode limit unchanged (WinAnsi, no embedded font) — applies to
  compiled manuscripts/songbooks/screenplays equally; DOCX/EPUB carry
  full Unicode.
- Screenplay PDF approximation limits listed above; a future lane
  could add dual dialogue + (MORE)/(CONT'D) using
  `paginateScreenplay` placements from the Fountain engine.
- DOCX/EPUB contents have no page numbers by design (see above).
- Compile order is caller order only; no binder/reorder UI yet
  (coordinator wiring above).
- Not device-verified; needs Jane's Note10+ share-sheet pass once wired.
