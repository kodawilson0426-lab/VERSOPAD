# VersoPad — Final device test script for Jane (1.2.0)

APK: `releases/VersoPad-1.2.0-debug.apk` — 13,358,301 bytes, sha256
`5fa3afaff204b6760fdf941caf3d3c80943a396e91d7fdf6cd60084987fb7d6c`,
versionCode 12, debug-signed, verify-apk 8/8, vitest 1195/1195,
tsc clean (off-device; `STATE.md`). **Nothing below is device-verified
until you run it** — this script is the verdict, not a formality.
Install over the previous build; documents carry over (additive only).
Before starting, export an encrypted backup of anything you care
about (Library → Backup & Sync): VersoPad stays out of Android Auto
Backup / phone transfer by design, so there is no automatic restore.

How to report: work top-down, note the step number + what happened
(screenshot if visual). P0 = must pass before any release talk;
P1 = should pass, fix-or-accept; P2 = polish/judgment calls only
you can make (look, feel, wording).

## P0 — Core: install, write, survive, privacy, export

1. **Install/upgrade**: install 1.2.0 over your current build. Old
   documents all present, open correctly, nothing blank/reset.
2. **Cold start**: force-stop, relaunch — time to library usable;
   first document open (canvas loads lazily now; a brief
   "Opening your document…" is expected, a hang/blank is not).
   Repeat after reboot if you can.
3. **Write + autosave**: new song, type several bars across two
   sections, watch save status; kill the app mid-edit, reopen —
   text exactly as left. Airplane mode on: everything still works.
4. **Sections/editor**: add/reorder/relabel sections, undo/redo,
   find/replace, bar numbers correct, labels not counted as lyrics.
5. **Private entry (the big one)**: make a journal entry private
   with a passphrase → library shows only "Private entry", search
   finds no snippet, wrong passphrase reveals nothing, correct one
   unlocks in memory, auto-lock after timeout/backgrounding.
   Change passphrase; then remove privacy (armed confirm, exact
   wording) and confirm it becomes a normal document. Repeat
   make-private so you end in the state you want.
6. **Private audio**: in a private doc, record a voice take and
   attach a beat; lock it — no record/play while locked; unlock —
   both play. Make a plain doc with takes private (old takes get
   encrypted), then remove privacy (exact count shown first,
   takes decrypt). Any take playable while locked = P0 fail.
7. **Export/share**: share TXT, Markdown, DOCX, PDF, EPUB, JSON
   (Fountain for a screenplay) to another app/files; open each —
   content complete, sections intact. Import a TXT/MD/Fountain/JSON
   file: arrives as a **new** document, never overwrites.
8. **Encrypted backup**: export `.versopad-backup` with a
   passphrase; import it back — review shows new/changed/conflict/
   unchanged honestly, local-only docs never deleted, wrong
   passphrase fails cleanly.
9. **Permissions**: mic permission asked only when you first record,
   never at launch; deny it once — app stays usable, recording
   explains itself; grant later in Settings and record.

## P1 — Fit, reader, focus, settings, animation

10. **Fit (every screen)**: library, canvas, every panel/sheet
    (Word Lab, board, binder, entities, history, ideas, sync,
    settings, help, compile sheet). Rotate landscape (sheets slide
    from the side), split-screen, largest system font, keyboard up.
    Anything clipped, tiny, overlapping, or unreachable? Note where.
11. **Reader Mode**: Read from a library card and from canvas, on a
    song, novel chapter, and screenplay. Typography controls,
    section jump, teleprompter play/pause (touch pauses), tap hides
    chrome, back exits cleanly.
12. **Pure Focus**: in canvas — chrome gone, stage-light dimming,
    typewriter scroll, timer/goal HUD, exit button and hardware
    back both work, keyboard up + landscape still usable.
13. **Settings/Help**: themes system/graphite/paper/high-contrast,
    text size + line spacing, focus-dimming and rhyme-highlight
    toggles, reduced motion — each visibly takes effect and
    survives relaunch. First-run help shows once; reopenable.
    Editor token colors readable in **every** theme.
14. **Animations/look**: sheets, cards, rhyme highlights, board
    drag, dialogs (focus trap: back/Escape closes only the top
    dialog). Smooth or janky? Anything generic/basic? Reduced
    motion actually calms it. Your blunt verdict is the point here.
15. **Library tools**: search finds body text (private docs never
    show snippets); bulk select → tag/export/delete; duplicate;
    sort + pin persist across relaunch.
16. **Hardware back everywhere**: from canvas, each panel, each
    dialog, Reader, Pure Focus, bulk-select, compile sheet — back
    should step out one level, never dump you out of the app or
    lose edits.

## P1 — Writing tools

17. **Rhyme/analysis**: end-word rhyme colors by family, strictness
    slider (perfect → slant → assonance), results ordered by
    strength, slang (finna, bruh, shawty…) rhymes, unknown words
    labeled *estimated*, teach a pronunciation override and see it
    win. Word Lab: rhyme, thesaurus, alliteration, pattern, saved
    words — first open loads the dictionary without freezing.
18. **Flow view**: internal rhymes dictionary-wide with exact
    coverage counts; numbers look sane on a real verse of yours.
19. **Music**: BPM/key, metronome (count-in/subdivisions/swing),
    beat player pinned per song, voice takes pinned to sections,
    line-follow, take export. Judge mic quality/latency — only
    your hardware can. Voice notes tab exists on novel/screenplay/
    journal/general too.
20. **Novel**: chapters/scenes, board drag (incl. cancel/drag
    outside), binder, entities, daily + session word goals,
    snapshots/branching, word-level diff in History (+/− words,
    inline highlights), presentation mode.
21. **Screenplay**: Fountain import/export round-trip, SmartType,
    scene/character/beat panels, page estimate with eighths —
    long dialogue split across pages accounts for (MORE)/(CONT'D),
    title page noted as unnumbered, acts listed. It is a labelled
    estimate (55 lines/page), not a typeset proof: judge whether
    the estimate is close enough to trust.
22. **Journal**: calendar (tap adjacent-month day, Today button),
    streaks, daily prompt + "Another prompt" (no repeats while
    browsing), writing-stats chart — private entries count toward
    days but their words are excluded and the label says so.
23. **Ideas inbox**: capture in library, convert to a section from
    the canvas Ideas tab (kind picker), converted badge; private
    target refuses with an honest note.
24. **Compile export** (new in 1.2.0): Compile button on a card and
    in bulk-select. Novel → manuscript (title page, contents,
    chapter page breaks) as DOCX/PDF/EPUB; several songs →
    songbook; screenplay → Courier PDF (labelled approximation:
    no dual-dialogue columns, no (MORE)/(CONT'D) in the PDF,
    Fountain stays exact). Private docs are skipped/refused from
    the library with a count, never compiled. Open the files:
    contents page numbers (PDF), order = library order shown in
    the preview.

## P1 — Cloud (only what you choose to configure)

25. **WebDAV / PocketBase** (your own server): test connection,
    upload, download, force a conflict — keep-both dialog, nothing
    silently overwritten, server only ever holds ciphertext.
    Verified off-device against real servers; your device
    round-trip is the missing proof.
26. **Drive/Dropbox/Firebase**: expect "Setup needed" — Connect is
    wired but providers stay unregistered until you register them
    (`docs/REGISTRATION-CLOUD.md`). Firebase additionally needs
    Google's pay-as-you-go **Blaze** plan (not free Spark) — under
    the $0 rule the default is skip; say so if you want it anyway.
    Nothing should fake-connect or error cryptically.

## P2 — Judgment calls

27. Look/identity: graphite/amber, rhyme-family colors, section
    spines — does it feel like *your* studio or a generic app?
28. Wording: private/backup warnings, setup-needed cards, help
    text — clear, honest, not scary in the wrong places?
29. Performance feel: typing in a long document, scrolling the
    library, opening Word Lab/thesaurus first time, battery/heat
    over a real writing session.
30. Anything missing you expected, or present you will never use?

## Known limits (expected — not bugs)

- PDF export (incl. compile) is WinAnsi: CJK/emoji/RTL become "?".
  DOCX/EPUB/TXT/MD/JSON are full Unicode. No embedded PDF font yet.
- Screenplay page count is an estimate; screenplay compile PDF is
  a labelled Courier approximation (see step 21/24).
- No passphrase recovery, no back door — by design.
- No Android Auto Backup / device-transfer restore: encrypted
  bundle export/sync is the only migration path.
- Drive/Dropbox/Firebase sync not available until registration
  (Firebase also needs Blaze); WebDAV/PocketBase need your server.
- Debug-signed build; release signing still needs your keystore
  via secure entry (`docs/RELEASE.md`). GitHub pushes of the
  0.8.0–1.2.0 checkpoints are queued for your approval.

## Your gates after this test

Device verdict (pass/fix list) · push approvals · keystore secure
entry · cloud registration + Firebase Blaze decision · privacy
policy URL + contact email + price · screenshots from this build.
