# L6 Export/import (M1)

Owner files: `src/export/index.ts` (single module, no dependencies,
original code), `tests/export.test.ts` (23 tests, all passing;
strict `tsc` clean on both files).

## API (import from `../export` or `../export/index`)

```ts
serializeTxt(doc: VersoDocument): string
serializeMarkdown(doc: VersoDocument): string
serializeJsonBackup(docs: VersoDocument[]): string
parseImport(name: string, text: string): {
  kind: "txt" | "markdown" | "json";
  documents: { id: string; title: string; bodyJson: string; bodyText: string }[];
}
```

`parseImport` throws `Error` with a user-readable message on malformed
input (empty file, invalid JSON, non-VersoPad JSON, unsupported
schemaVersion, backup with a malformed document, >2,000,000 chars) —
show `error.message` in the UI. It never returns a partial import.

Import always creates new documents: every returned document has a
fresh `id` (also fresh section ids for TXT/MD). Suggested UI flow per
document: `createDocument({title})` then
`saveDocument({id: created.id, title, bodyJson, bodyText})` — or use
the returned id if the bridge grows a create-with-body path. The
returned `id` is extra vs. the contract's `{title,bodyJson,bodyText}`
shape; consuming code can ignore it.

Suggested share filenames/MIME for `shareText`: `<title>.txt`
(`text/plain`), `<title>.md` (`text/markdown`),
`versopad-backup.json` (`application/json`).

## Formats

- **TXT**: title line, blank line, then per section a marker line and
  its lyric lines; one blank line between sections; trailing newline.
  Marker is `[Label]` when the label names the kind (`[Verse 1]`,
  `[Hook]`, `[Adlibs]`), else `[Kind] label`
  (`[Chorus] Big Singalong`) so kind+label both round-trip. Marks and
  heading levels flatten to plain lines (documented loss; use MD/JSON
  for fidelity). A lyric line that itself looks like a marker is
  escaped `\[Hook] ...` and imports back as a lyric.
- **MD**: `# title`, blank, `## [Kind] label` per section, lines with
  `**bold**` / `*italic*` / `***both***`. Literal `\ * _ \` [ ]` in
  lyrics are backslash-escaped; a lyric line starting with `#` is
  escaped `\#`. Heading blocks levels 1–3 export as `###`/`####`/
  `#####` (never colliding with `#` title / `##` section) and import
  back to levels 1–3. Edge spaces of a marked run stay outside the
  markers (`*soft* and`), so that space imports unmarked; text is
  unchanged.
- **JSON backup**: `{app:"VersoPad", schemaVersion:1,
  exportedAt:<ISO 8601>, documents:[full VersoDocument]}`, pretty
  printed. Import validates the whole shape before returning anything;
  `bodyJson` is preserved byte-for-byte (section ids included — they
  are document-scoped), document id is regenerated, `bodyText` is
  re-derived from the body so it can never be stale.

## Import behavior

- Kind detection: extension first (`.json`, `.md`/`.markdown`,
  `.txt`/`.text`); otherwise content (`{`/`[` → JSON, `# `/`## [`
  headings → Markdown, else TXT).
- TXT title is only read from the file when it matches our shape
  (title, blank, marker); otherwise the title comes from the filename
  and every line is content. Plain text with no markers → one
  `{kind:"verse", label:"Verse 1"}` section. Foreign markers
  (`[Verse 1]`, `[Chorus]`, `[Bridge]`, `[Ad-libs]`, …) split
  sections; unknown bracket lines (`[laughter]`, `[Part 1] go`) stay
  lyric lines — no silent loss.
- MD: first `# ` line is the title (else filename); `## [Kind] label`
  and `## [Label]` split sections; a foreign `## Some Part` heading
  becomes a section with that label (kind inferred if the label names
  one, else verse); `###`–`######` become heading blocks; a later
  `# ` line becomes a level-1 heading block. Emphasis parsing supports
  `**`, `__`, `*`, `_` (underscore only at word boundaries, so
  `snake_case` stays literal), nesting, and backslash escapes;
  unclosed markers stay literal text.
- Blank lines inside a section are lyric lines and round-trip; exactly
  one blank line before a section marker is treated as the structural
  separator. CRLF/CR normalize to LF. Titles are whitespace-collapsed
  and capped at 500 chars; empty title → `Untitled`.

## bodyText

Always re-derived, never trusted from input: lyric lines only
(paragraphs joined `\n`, hard_break → `\n`), sections separated by one
blank line, section labels excluded — per contract M1.

## Compatibility / edge cases

- M0 documents (top-level blocks, no sections) export as one
  Verse 1 section, matching the editor migration. Loose blocks mixed
  with sections wrap the same way.
- Export of a document whose `bodyJson` is corrupt falls back to its
  `bodyText` as one verse section (words preserved). JSON *import* is
  strict instead: a backup document with unparseable/non-doc bodyJson
  rejects the whole backup with a message naming the document.
- Unknown block/inline node types contribute their text; unknown marks
  are dropped in TXT/MD (text kept), preserved exactly in JSON.
- A section with no blocks exports as one empty line and imports as
  one empty paragraph.

## Tests

`npx vitest run tests/export.test.ts` — 23/23 passing. Covers exact
TXT output; MD marks/escapes/headings; MD round trip preserving
sections/lines/marks/blank lines; TXT round trip preserving
kinds/labels/lines incl. marker-looking lyrics; JSON shape, exact-body
round trip, fresh distinct ids across documents and repeated imports;
plain TXT/MD import; foreign markers; content-based detection; M0 and
corrupt-body handling; malformed JSON/backup/empty-file errors.
