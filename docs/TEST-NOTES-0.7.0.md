# VersoPad 0.7.0 — test notes for Jane (Note10+, 2026-12-28 18:00 EST)

APK: `releases/VersoPad-0.7.0-debug.apk` — 12,072,990 bytes, sha256
`64fff10da6f7533f8eb2b120b738a70ccb3e7ae6faf1ddcbe9a85db77404b1bf`,
versionCode 7, debug-signed. Install over any earlier VersoPad;
your documents carry over (additive migration).

Permissions now: RECORD_AUDIO (voice takes), INTERNET (only for
optional encrypted cloud sync you configure; app is local-first,
no account, no analytics).

## Please test, in order
1. **Basics**: create a song, type verses, kill the app, reopen —
   text still there? Keyboard/stats bar feel?
2. **Sections + rhyme**: add hook/bridge, reorder, rhyme colors on
   line endings, Word Lab rhymes + synonyms (first thesaurus open
   loads the dictionary — note any lag).
3. **Music**: Perform strip — metronome count-in, import a beat,
   loop, record a take pinned to a section, play it back, export it.
4. **Other types**: new novel (chapters), poem (stanzas), screenplay
   (scene view + Fountain export), journal entry.
5. **Private**: create a private journal entry, lock it, background
   the app, reopen — passphrase required? Wrong passphrase clean?
6. **Board/binder**: folders/tags on library, board cards, goal.
7. **History/clips/inbox**: snapshot, restore, clip a line, capture
   an idea and convert it.
8. **Export**: TXT/MD/DOCX/PDF/EPUB share sheet — do files open?
9. **Backup**: Backup & Sync tab → encrypted backup export with a
   passphrase, then import it back (review screen, conflicts).
10. **Cloud cards**: Drive/Dropbox/Firebase show "Setup needed" —
    that's correct until registration (docs/REGISTRATION-CLOUD.md);
    connect flow (browser sign-in → back into app) is wired and
    ready for your client IDs. WebDAV only if you have a server;
    password saves in the device secure store.
11. **PocketBase card** in Backup & Sync: setup-needed until you
    self-host (server/README); same encrypted-only rule.
12. **Thesaurus load**: first synonyms open should stay responsive
    (chunked dictionary parse) — note any freeze.

## Known limits (honest)
- Nothing here was device-tested before this build; expect rough
  edges, especially mic recording, share sheet, thesaurus load time.
- Cloud providers can't connect until you register them (your
  accounts); adapters are built + mock-tested, UI says setup needed.
- Release signing still needs your keystore password via secure
  entry; this is a debug build.
- WordNet asset ships in the APK but is excluded from GitHub
  snapshots (size limit); regenerable via reference/wordnet_compile.py.

GitHub: 0.4.0–0.7.0 committed locally and QUEUED for your approval
(checkpoint rule). 0.3.0 was pushed (bf91f88) under the earlier
auto-approval before the rule change.
