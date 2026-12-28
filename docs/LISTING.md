# VersoPad — Store Listing Draft (D3, 2026-12-28)

Draft only. Nothing here is submitted, and no store account action has
been taken. Copy is written to match the 0.4.0 build as verified
off-device (`STATE.md`); items that still need Jane's on-device test,
his keystore, or provider registration are marked
**[device-unverified]** / **[pending]** and must be re-checked against
the actual submitted build before this copy is used anywhere public.
Do not claim a feature below that is not in the shipped build at
submission time.

## Title

**VersoPad — Writing Studio** (30-char store title limit: 25 chars)

Alternatives if taken / for A/B later: "VersoPad: Lyrics & Writing",
"VersoPad — Songs, Poems, Books". Package: `com.coldakoda.versopad`.

## Short description (≤80 chars)

> Local-first writing studio for songs, poems, novels, scripts & journals.

(72 chars. Alt: "Write songs, poems, novels and scripts — offline, private, no account.")

## Full description (draft)

VersoPad is a writing studio that lives on your phone, not in someone
else's cloud. No account. No ads. No tracking. Your words are stored
on your device, and the app works fully offline.

**Built for songwriters first.** Write in sections — verse, hook,
bridge, adlibs — with bar numbering and live analysis as you type:
syllables, stress patterns, and end-word rhymes colored by rhyme
family, powered by a full pronunciation dictionary bundled in the app.
A strictness control lets you demand perfect rhymes or open the door
to slant and assonance. Word Lab searches rhymes and a bundled
thesaurus (synonyms, antonyms, related words), alliteration and
pattern search included. Set your BPM and key, run the metronome,
play a beat against the page, and record voice takes pinned to the
section they belong to. **[device-unverified: microphone capture and
beat playback on real hardware]**

**One library for everything you write.** The same section engine
carries novels (chapters, scenes, board and binder, character/place
entities, word goals), poems (stanzas, flow view), screenplays
(Fountain import/export, scene/character panels), journals, and
general documents. Snapshots, branching, diff, command palette, and
stage-light focus mode — current section lit, the rest dimmed — work
across all of them.

**Private means private.** Mark an entry private and its body is
encrypted on-device with AES-GCM, key derived from your passphrase.
The stored title is just "Private entry", unlock happens in memory
only, and a wrong passphrase reveals nothing. There is no recovery
and no back door — that is the point.

**Your files, your formats.** Export TXT, Markdown, Word (DOCX), PDF,
EPUB, JSON backup, and Fountain for screenplays, through the system
share sheet. Import brings documents in as new copies — it never
overwrites what you have.

**Optional encrypted backup & sync.** Export a passphrase-encrypted
backup of your whole library, or sync that encrypted bundle to your
own WebDAV server. Conflicts keep both copies and ask you; nothing is
ever silently overwritten, and no server ever sees your plaintext.
Google Drive, Dropbox, and Firebase sync are in preparation and will
be offered only as optional, encrypted, your-own-account destinations
— VersoPad will never require an account. **[pending: provider
registration + sign-in wiring; do not advertise as available until
shipped and device-tested]**

Honest limits, up front: rhyme analysis is dictionary-backed for
known words and clearly labeled *estimated* for words the dictionary
doesn't know; you can teach it your own pronunciations. Backup
strength is your passphrase strength. VersoPad is a writing tool, not
a DAW — takes are for capturing ideas against the page.

## Feature bullets (for listing / promo text)

- Local-first, offline, no account, no ads, no analytics/tracking
- Song sections with bar numbering; live syllable/stress/rhyme analysis
- Rhyme-family colors + strictness (perfect → slant → assonance)
- Word Lab: rhyme search, thesaurus, alliteration, pattern, saved words
- Metronome, per-song beat player, voice takes pinned to sections
  **[device-unverified]**
- Novel board/binder/entities/goals; screenplay Fountain round-trip
- Private journal entries, AES-GCM encrypted, passphrase unlock
- Export TXT/Markdown/DOCX/PDF/EPUB/JSON/Fountain; safe import
- Encrypted whole-library backup; optional WebDAV sync, keep-both
  conflicts **[device-unverified against a real server]**
- Stage-light focus mode, snapshots/branching/diff, command palette

Not to claim yet: Drive/Dropbox/Firebase sync (setup-needed, Connect
not wired), PocketBase sync in-app (server package only), any
"cloud" wording that implies a VersoPad account or server, iOS/desktop
versions, collaboration.

## Category / rating / contact (draft, Jane to confirm)

- Category: Productivity (alt: Tools). Tags: writing, lyrics,
  songwriting, journal, screenwriting, poetry.
- Content rating: expected Everyone (no user-generated content is
  shared by the app itself; questionnaire answers are Jane's to give
  at submission).
- Contact email / developer name / privacy-policy URL: **[pending —
  Jane supplies; a hosted privacy policy URL will likely be required
  by the store and by Google OAuth verification if Drive sync ships
  publicly. No URL is invented here.]**
- Price: **[pending — Jane's decision; nothing in the app currently
  charges anything.]**

## Privacy / Data-safety answers (draft)

Re-verify against the final submitted manifest and feature set
(`docs/RELEASE.md` gate). Based on the 0.4.0 manifest
(`RECORD_AUDIO`, `MODIFY_AUDIO_SETTINGS`, `INTERNET`) and code:

- **Data collected by VersoPad/developer: none.** No account, no
  analytics, no ads, no third-party tracking SDKs, no VersoPad server.
- **Data shared: none by default.** Data leaves the device only when
  the user explicitly exports/shares a file or configures and triggers
  sync to a destination they chose (their WebDAV server today; their
  own Drive/Dropbox/Firebase account if/when those ship). Synced
  payload is an end-to-end-encrypted bundle; the destination sees
  ciphertext, size, timing, and bundle creation time — not content.
  Store-form wording must disclose this optional user-directed
  transfer accurately rather than a blanket "no data leaves the
  device."
- **Audio:** voice takes are recorded only when the user starts
  recording, stored on-device with the document, and included in
  exports/backups only as part of the user's own files/bundle.
  **[device-unverified]**
- **Encryption in transit:** sync transport is HTTPS-only (plain HTTP
  refused except localhost; cleartext forbidden in network security
  config). **Encryption at rest:** private entries AES-GCM on-device;
  sync credentials in Android Keystore-backed storage excluded from
  backups; ordinary documents in app-private SQLite.
- **Deletion:** delete documents in-app, or uninstall to remove local
  data. Copies the user exported/synced are under the user's control
  at that destination.
- **Account deletion:** not applicable — no accounts.

### Permission justifications (store / review notes)

- `RECORD_AUDIO` (+ `MODIFY_AUDIO_SETTINGS`): in-app voice takes for
  songwriting, requested at runtime only when recording starts.
  Microphone hardware declared not required, so the app installs on
  devices without one. No background recording.
- `INTERNET`: solely optional, user-configured sync of the encrypted
  backup bundle to the user's own server/account. No request is made
  until the user configures sync and triggers it; no analytics/ads
  endpoints exist. `ACCESS_NETWORK_STATE` is deliberately not
  requested.

## Screenshot shot-list

Capture on Jane's Note10+ from the release-candidate build (real
device, real rendering — no emulator mockups passed off as device
shots). Use original sample text written for the listing; no
third-party lyrics, names, or logos. Dark graphite/amber identity
throughout; 6–8 shots, phone portrait first.

1. **Song canvas** — verse + hook sections, bar gutter, rhyme-family
   colors visible, stats bar. Caption: "Bars, rhymes and flow, live
   as you write."
2. **Word Lab** — rhyme results with strictness control (or thesaurus
   mode). Caption: "A rhyme and thesaurus lab that works offline."
3. **Stage-light focus** — one section lit, rest dimmed.
   Caption: "Focus mode dims everything but the line you're on."
4. **Library** — mixed docTypes (song/novel/screenplay/journal cards).
   Caption: "Songs, novels, scripts and journals in one library."
5. **Screenplay** — Fountain-formatted scene + character panel.
   Caption: "Screenplays with real Fountain import/export."
6. **Novel board/binder** — chapter cards + entities.
   Caption: "Plan the book, not just the page."
7. **Private journal** — locked "Private entry" + unlock prompt (no
   real private content). Caption: "Private entries, encrypted on
   your device."
8. **Backup & Sync** — encrypted backup + WebDAV card (provider cards
   only if/when Connect actually ships; otherwise crop or omit).
   Caption: "Optional encrypted backup. Your server, your keys."
9. Optional: **performance strip / metronome + take** once
   device-verified. Caption: "Metronome, beat and voice takes on the
   page."

Also needed at submission: app icon (exists in-app; export store
sizes), feature graphic (1024×500, original artwork only — verse-line
motif from the existing identity), and tablet shots only if tablet
support is claimed (currently not claimed).

## Pre-submission honesty checklist

- [ ] Jane on-device test passed for every feature pictured/claimed
      (mic, share sheet, picker, WebDAV round-trip).
- [ ] Provider sync either shipped + tested (then update copy) or
      still clearly "in preparation."
- [ ] Privacy policy URL live; contact email set; price decided.
- [ ] Data-safety form answers re-verified against submitted build.
- [ ] Screenshots from the submitted build, original sample text.
- [ ] Signing configured by Jane; listing submitted under his account.
