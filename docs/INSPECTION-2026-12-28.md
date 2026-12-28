# Universal Creative Writing Studio — Inspection

Date: 2026-12-28. Status: prompt inspected; no code written yet.
Source: Jane's "MASTER ENGINEERING PROMPT — UNIVERSAL CREATIVE WRITING STUDIO" (this chat).

## Verdict

Strong product/engineering brief. Keep it as the governing spec, with the
corrections below. It aligns with Jane's standing principal-engineering rules
(~/AGENTS.md) and the unified workflow (~/workspace/engineering-workflow.md):
inspect first, no placeholders, real tests, honest completion reports, $0
upfront, original implementation (study benchmarks, never copy).

## Existing-project inspection (2026-12-28)

- No existing writing-studio project, repo, or goal in ~/workspace. This is a
  new project; nothing to preserve or migrate.
- Reusable prior art, concepts only until code is reviewed: UPRISE lyric
  scoring (rhyme endings, syllables, vocabulary) and phoneme parsing in
  ~/workspace/uprise/; Hybrid Voice Morph phonetic thinking in
  ~/workspace/vocal-tech/. Do not lift code blindly — UPRISE is a single-file
  game build, not a typed library.
- Environment: Node v24.22.1, npm 10.9.4, Python 3.12.3, git 2.43.0.
  React + TypeScript + Vite is buildable here. No local git repo exists for
  this project yet (same open decision as Jane's other projects).

## What the prompt gets right

- Priority order (correctness > writing feel > performance > architecture >
  visuals > breadth) and the ban on fake/placeholder controls.
- Local-first, no mandatory account/cloud/AI, offline-capable, $0 stack.
- One engine, specialist workspaces; rap/lyric as flagship.
- Phonetic (not spelling) rhyme engine, uncertainty shown honestly, manual
  pronunciation overrides.
- Canonical document model separate from editor internals; round-trip tests.
- Licensing gate before adopting any dependency or dataset.

## Risks and gaps to fix before coding

1. **Scope = ~9 products.** Novel, screenplay, journal, graph, performance
   studio, and 8 export formats cannot all be "complete" in early phases.
   Fix: vertical slice first (below); other workspaces enter as real,
   tested increments, never shells with dead controls.
2. **First platform undecided.** Prompt says mobile-responsive + Tauri
   desktop. Jane writes on his phone (Galaxy Note10+). Recommendation:
   phone-first installable PWA first (offline, IndexedDB), same codebase
   wrapped by Tauri later. Needs Jane's yes — it changes layout priorities.
3. **Phase order delays the differentiator.** Phases 1–2 (generic shell +
   engine) before any rap tool risks a polished empty editor. Fix: build
   the rap song document end-to-end inside the foundation phase.
4. **No measurable acceptance criteria**, despite "a phase is complete only
   when its acceptance criteria pass." Add budgets: keystroke-to-paint,
   cold start, rhyme-query latency, max document size tested, autosave
   recovery test. Numbers set in ROADMAP before Phase 1 code.
5. **Document model under-specified.** Tiptap/ProseMirror JSON, Markdown,
   and Fountain pull in different directions. Decide one versioned canonical
   schema (sections/blocks/marks/annotations) with adapters; editor state is
   a view, never the archive. Schema migrations tested from v1.
6. **License traps in the preferred list** (verify each at adoption, record
   in LICENSES.md): aubio is GPL — avoid; Hunspell dictionaries vary
   (some GPL/LGPL) — check per dictionary; CMUdict and WordNet are
   permissive with attribution — confirm exact terms; Tiptap core is MIT
   but several official extensions are paid — core only; shadcn/ui is
   copy-in code (MIT) — fine, but it can make the UI look generic, which
   the prompt forbids, so use Radix primitives + our own design system.
7. **Journal "private" needs more than local storage.** IndexedDB is not
   encrypted. If privacy is a selling point: optional passphrase encryption
   (WebCrypto) for private docs/backups, designed in from the schema stage.
8. **Collaboration (Yjs/Hocuspocus) conflicts with local-first privacy**
   and is the largest hidden cost. Defer until after single-user release;
   keep document IDs/CRDT-friendliness in mind, build nothing yet.
9. **Export breadth is a tarpit.** DOCX/PDF/EPUB/FDX each need fidelity
   work. Order: TXT, Markdown, JSON backup, Fountain first; DOCX/PDF next;
   EPUB/FDX when their workspaces ship.
10. **Nine project docs is token waste** and duplicates Jane's existing
    workflow. Use the established set: README (identity), ARCHITECTURE.md,
    ROADMAP.md (with acceptance criteria), STATE.md, CONTEXT.md (decisions),
    CHANGELOG.md, LICENSES.md, .agents/memory/. One home per fact.
11. **Three full UI directions** is expensive. Do three lightweight concept
    boards (palette/type/layout for the rap canvas), pick one with Jane,
    then build the design system once.
12. **Missing product decisions:** final name, who it's for first beyond
    Jane, free vs paid later, distribution (PWA link vs app stores),
    English-only pronunciation at launch (state it plainly in-app).

## Recommended first milestone (vertical slice, not a shell)

"Write a song on your phone, close it, reopen it, lose nothing."

- App shell: library (left/bottom on phone), writing canvas, contextual
  tools panel; dark-first design system, light theme, reduced motion.
- Song document: title, reorderable sections (verse/hook/bridge/intro/
  outro/ad-libs/notes), bar numbering, word/line/syllable counts.
- Editor: Tiptap core, undo/redo, search/replace, autosave to IndexedDB
  (Dexie) with visible save state + recovery after kill/reload.
- Rhyme/syllable engine v1: CMUdict-backed perfect + slant + multisyllabic
  end rhymes, per-line syllable/stress, strictness control, custom-word
  overrides, uncertainty labeled. Runs in a Web Worker, debounced.
- Word Lab v1: rhyme search with syllable/length filters, saved words.
- Export: TXT, Markdown, JSON backup/restore. Import: TXT/Markdown/JSON.
- Tests: Vitest unit (rhyme/syllable known cases, schema round-trip,
  autosave/recovery), Playwright user path (create → write → reload →
  export), no console errors, phone + desktop layouts.

Explicitly not in milestone 1: novel/screenplay/journal workspaces,
collaboration, audio recording, graph, DOCX/PDF/EPUB/FDX. They stay on the
roadmap as later tested increments — no placeholder screens for them.

## Decisions needed from Jane

1. Phone-first PWA first (recommended) vs desktop-first?
2. Start milestone 1 now under this corrected plan, or revise the prompt
   further first?
3. Local git repo for this project (checkpoint commits), yes/no?
