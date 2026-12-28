# L4 — Editor layer (ProseMirror primitives)

Original editor layer on ProseMirror core only (Tier B): `prosemirror-model`,
`prosemirror-state`, `prosemirror-view`, `prosemirror-keymap`,
`prosemirror-commands`, `prosemirror-history`. No Tiptap, no
`prosemirror-schema-basic`, no `prosemirror-inputrules` (not an approved M0
dep — headings are keymap-driven instead of markdown input rules).

**Dependencies lane 2 must include** (the six packages above; code uses only
long-stable APIs, verified against model 1.26 / state 1.4.4 / view 1.46 /
keymap 1.2.3 / commands 1.7.3 / history 1.5.3).

## Files

| File | Contents |
|---|---|
| `src/editor/schema.ts` | `versoSchema`, `emptyDoc()`, `docFromJson()` |
| `src/editor/Editor.tsx` | `VersoEditor` React component (imports `editor.css`) |
| `src/editor/text.ts` | Pure text conversion: `emptyDocJson`, `textToDocJson`, `docJsonToText`, `docObjectToText` |
| `src/editor/editor.css` | Editor typography/layout, placeholder |
| `src/editor/index.ts` | Barrel export — UI lane imports from `src/editor` |

## Schema design

Deliberately tight for M0:

- `doc` — content `block+`
- `paragraph` — block, `inline*`, DOM `<p>`
- `heading` — block, `inline*`, `attrs.level` default 1 (1–3), DOM `<h1>`–`<h3>`, `defining: true`
- `hard_break` — inline, not selectable, DOM `<br>`
- `text` — inline
- Marks: `strong` (`<strong>`, parses `<b>` too), `em` (`<em>`, parses `<i>` too)

No blockquote/list/underline/code in M0. Future additions must keep old
stored `bodyJson` valid under the new schema.

Robustness: `docFromJson(bodyJson)` never throws. `""`, invalid JSON, a
non-`doc` root, unknown node types, or content violating the schema all
fall back to an empty document (one empty paragraph). It calls
`doc.check()` because `nodeFromJSON` alone does not validate content
expressions. Heading `level` is clamped to 1–3 at DOM serialization since
`nodeFromJSON` does not validate attr values.

## Exports / signatures

```ts
// Editor.tsx
interface VersoEditorProps {
  initialBodyJson: string;
  onChange: (bodyJson: string, bodyText: string) => void;
  ariaLabel?: string;      // default "Document editor"
  placeholder?: string;    // default "Write the first bar…"
}
function VersoEditor(props: VersoEditorProps): JSX.Element

// schema.ts
const versoSchema: Schema
function emptyDoc(): Node
function docFromJson(bodyJson: string): Node   // never throws

// text.ts (pure, no ProseMirror import — lane 7 tests these)
function emptyDocJson(): string
function textToDocJson(text: string): string   // \n -> paragraphs, CRLF normalized
function docJsonToText(bodyJson: string): string  // invalid -> ""
function docObjectToText(doc: unknown): string    // same, from parsed object
```

Text semantics: blocks joined by `\n`; `hard_break` → `\n`; marks add no
characters; empty doc → `""`; trailing empty paragraph → trailing `\n`
(analysis contract ignores it). `docJsonToText(textToDocJson(t)) === t` for
`\n`-only text. `textToDocJson` always produces paragraphs (plain text has
no heading/mark info) — for seeding/imports, not formatted round-trips.

## Component behavior / integration notes for lane 3

- `initialBodyJson` is read **once at mount**; later prop changes are
  ignored so the cursor/selection is never clobbered. **Open a different
  document by remounting with a new `key`** (e.g. `key={document.id}`).
- `onChange` fires on every doc-changing transaction with serialized
  `bodyJson` + derived `bodyText`, ready for `saveDocument`. No debounce in
  the editor — the UI lane debounces autosave.
- `onChange` identity may change freely between renders; the `EditorView`
  is created once and destroyed on unmount (StrictMode double-mount safe).
- Keymap: `baseKeymap` + history (`Mod-z` undo, `Mod-y` / `Shift-Mod-z`
  redo), `Mod-b` strong, `Mod-i` em, `Mod-Alt-0` paragraph,
  `Mod-Alt-1/2/3` heading levels, `Shift-Enter` hard break. No formatting
  toolbar in M0 (per spec).
- Android WebView: editable DOM gets `autocapitalize="sentences"`,
  `autocorrect="on"`, `spellcheck="true"`, `role="textbox"`,
  `aria-multiline="true"`, and the `aria-label`.
- Placeholder: `data-placeholder` attr + `vp-editor--empty` class toggled
  when the doc is a single empty block; CSS `::before` renders it.
- Assumes Vite + `jsx: react-jsx` and a `vite-env.d.ts` CSS-module
  declaration (lane 2 scaffold) for the `editor.css` import.

## CSS vars consumed (lane 3 tokens, all with fallbacks)

`--vp-color-text`, `--vp-color-muted` (placeholder), `--vp-color-accent`
(caret/selection), `--vp-color-surface` (background; transparent default),
`--vp-color-border` (reserved), `--vp-font-body`, `--vp-editor-font-size`
(1.125rem), `--vp-editor-line-height` (1.65), `--vp-editor-max-width`
(42rem reading column). Editor renders correctly with none of them defined.

## Decisions

- Keymap-only headings instead of input rules: avoids an unapproved dep;
  revisit in M1 if markdown shortcuts are wanted.
- `text.ts` walks raw JSON instead of importing ProseMirror, so bodyText
  derivation is unit-testable in isolation and tolerant of unknown nodes
  (unknown blocks still contribute their text rather than dropping words).
- Invalid stored docs open empty instead of crashing; the stored row is
  only overwritten if the user actually edits.

## Verification status

- Project check (after lane 2 landed): `npx tsc --noEmit` in the project
  root — **zero errors in `src/editor/**`**; the only project error is
  `src/main.tsx` importing `./App` (lane 3 not yet landed).
- Stricter scratch check at `/tmp/vp-l4-check` (six ProseMirror packages +
  React 19.3.1 + TypeScript 7.1.2): `tsc --noEmit` over `src/editor/**`
  with `strict`, `noUncheckedIndexedAccess`, `verbatimModuleSyntax`,
  `jsx: react-jsx`: **passed, zero errors**.
- Runtime assertions (compiled `text.ts`/`schema.ts`, run under Node 24):
  **all passed** — empty/invalid JSON fallbacks, invalid-content fallback,
  text round-trips (incl. trailing newline, CRLF), heading/mark/hard_break
  extraction, out-of-range heading level, generated JSON validating under
  the real schema via `nodeFromJSON().check()`.

Not verified: in-browser/WebView rendering and IME/autocorrect behavior on
the Note10+ — needs the coordinator's integrated build + on-device check.
